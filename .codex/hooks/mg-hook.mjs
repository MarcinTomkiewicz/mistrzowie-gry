import fs from 'node:fs';
import path from 'node:path';
import {
  repo,
  rel,
  hash,
  snapshot,
  changed,
  getTicket,
  saveTicket,
  assertScope,
  observation,
  markHook,
} from '../../scripts/mg-codex/repo.mjs';

import {
  checkout,
  assertIdentity,
  freshReceipt,
  hasCompactReceipt,
} from '../../scripts/mg-codex/delivery-policy.mjs';

const output = (data) => console.log(JSON.stringify(data));
const deny = (reason) => ({
  hookSpecificOutput: {
    hookEventName: 'PreToolUse',
    permissionDecision: 'deny',
    permissionDecisionReason: 'MG GateGuard: ' + reason,
  },
});
const block = (reason) => ({
  decision: 'block',
  reason: 'MG Delivery Gate: ' + reason,
});
const context = (event, text) => ({
  hookSpecificOutput: { hookEventName: event, additionalContext: text },
});
function prohibitedCommand(command) {
  // Guardrail for common direct commands, not a shell parser or a security sandbox.
  const chunks = command.split(/(?:\r?\n|&&|\|\||[;|])/);
  for (const raw of chunks) {
    const s = raw.trim();
    if (
      /\b(?:npm|pnpm|yarn)(?:\.cmd|\.exe)?\s+(?:(?:run|run-script)\s+)?['"]?copy:changes(?=['"\s]|$)/i.test(
        s,
      ) ||
      /\bnode(?:\.exe)?\s+['"]?[^\n]*?copy-git-changes\.mjs(?=['"\s]|$)/i.test(
        s,
      )
    )
      return 'Review package creation is reserved for Marcin.';
    const gitMatch =
      /(?:^|\s)(?:git(?:\.exe)?)(?:\s+(?:-C|-c|--git-dir|--work-tree)\s+(?:"[^"]*"|'[^']*'|\S+))*\s+([\w-]+)/i.exec(
        s,
      );
    if (
      gitMatch &&
      !/^(?:status|diff|log|show|rev-parse|ls-files|ls-tree|grep|blame|cat-file|describe|shortlog|name-rev|show-ref|merge-base|rev-list|reflog|check-ignore|check-attr|config|remote|branch|tag)$/i.test(
        gitMatch[1],
      )
    )
      return 'Git writes/network operations are reserved for Marcin.';
    if (
      gitMatch &&
      /^(?:config|remote|branch|tag|reflog)$/i.test(gitMatch[1])
    ) {
      const tail = s.slice(gitMatch.index + gitMatch[0].length).trim();
      const safe = {
        config: /^--(?:get(?:-all|-regexp)?|list)\b/,
        remote: /^(?:-v)?$/,
        branch: /^(?:--show-current|--list(?:\s+[^-].*)?|-a|-r)?$/,
        tag: /^(?:--list|-l)?$/,
        reflog: /^(?:show)?$/,
      }[gitMatch[1].toLowerCase()];
      if (!safe.test(tail))
        return 'Only explicit read-only Git commands allowed.';
    }
    if (gitMatch && /\b(?:--output(?:=|\s)|--ext-diff|--textconv)\b/.test(s))
      return 'Git output or external commands not allowed.';
    if (
      /^(?:&\s*)?(?:zip(?:\.exe)?|7z(?:\.exe)?|Compress-Archive)\b/i.test(s) ||
      /\b(?:tar\s+[^\n]*\.zip|make_archive\([^\n]*['"]zip['"])/i.test(s)
    )
      return 'ZIP archive creation is permanently banned.';
    if (
      /^(?:&\s*)?(?:(?:npx|npm\s+exec|pnpm\s+dlx|yarn\s+dlx)(?:\s+--[\w-]+|\s+--)*\s+)?(?:supabase(?:\.exe|\.cmd)?|["'][^"']*[\\/]supabase(?:\.exe|\.cmd)?["'])(?:\s|$)/i.test(
        s,
      )
    )
      return 'Supabase CLI is reserved for Marcin.';
    if (
      /^(?:&\s*)?(?:supabase(?:\.exe)?\s+(?:db\s+(?:push|reset)|migration\s+(?:up|repair)|functions\s+(?:deploy|delete)|secrets\s+(?:set|unset)|storage\s+(?:cp|rm|mv))|(?:npm|pnpm|yarn)\s+(?:publish|run\s+[\w:-]*(?:deploy|publish|release))|(?:gh\s+(?:pr\s+(?:create|merge)|workflow\s+run|run\s+rerun|release\s+create))|(?:vercel|netlify|firebase)\s+deploy)\b/i.test(
        s,
      )
    )
      return 'Deployment or operational mutation is reserved for Marcin.';
    if (
      /^(?:&\s*)?(?:rm|rmdir|del|erase|mv|cp|touch|mkdir|New-Item|Remove-Item|Move-Item|Copy-Item|Set-Content|Add-Content|Out-File|Clear-Content|sed\s+-[^ ]*i|tee)\b/i.test(
        s,
      ) ||
      /(?:^|\s)(?:>>?|2>)\s*[^&]/.test(s)
    )
      return 'Use scoped apply_patch for source edits; shell writes are not authorized.';
    if (
      /^(?:&\s*)?(?:python(?:3|\.exe)?|node(?:\.exe)?|ruby|perl|powershell|pwsh)\s+(?:-c|-e|-Command|--eval)\b/i.test(
        s,
      )
    )
      return 'Inline interpreter execution is not an approved source-edit route.';
  }
  return null;
}
function patchPaths(root, input) {
  const cmd = input.tool_input?.command;
  if (typeof cmd !== 'string') throw Error('Unsupported apply_patch input');
  const cwd = input.tool_input?.workdir || input.cwd || root;
  return [
    ...cmd.matchAll(
      /^\*\*\* (?:Update File|Add File|Delete File|Move to): (.+?)\s*$/gm,
    ),
  ].map((m) => rel(root, path.resolve(cwd, m[1])));
}
let input, root;
try {
  input = JSON.parse(fs.readFileSync(0, 'utf8'));
  const event = input.hook_event_name;
  root = repo(input.cwd || process.cwd());
  const ticket =
    input.session_id && input.turn_id
      ? hash(JSON.stringify([input.session_id, input.turn_id])).slice(0, 32)
      : null;
  if (event === 'SessionStart') {
    output(
      context(
        event,
        'MG: read AGENTS.md. Use project skills and explicit GateGuard before editing. Trust does not authorize excluded operations.',
      ),
    );
  } else if (event === 'UserPromptSubmit' && ticket) {
    if (!getTicket(root, ticket))
      saveTicket(root, ticket, {
        baseline: snapshot(root),
        head: checkout(root),
        started: new Date().toISOString(),
      });
    markHook(root, ticket, event);
    output(
      context(
        event,
        'MG GateGuard ticket for this turn: ' +
          ticket +
          '. Use this exact --ticket on preflight, format and verify. No mutation before preflight. Read-only tasks need no preflight. No prompt text is stored.',
      ),
    );
  } else if (event === 'PreToolUse') {
    const name = input.tool_name || '';
    // Marker failures cannot turn a deny into allow; receipt is never trusted without the real gate.
    if (ticket) {
      try {
        markHook(root, ticket, event);
      } catch {}
    }
    let reason = null;
    if (name === 'apply_patch') {
      const state = ticket && getTicket(root, ticket);
      const paths = patchPaths(root, input);
      if (!state?.scope?.length)
        reason = ticket
          ? 'Run GateGuard preflight with --ticket ' +
            ticket +
            ' before editing.'
          : 'Host did not expose a turn identity; cannot authorize patch. Report hook blocker.';
      else if (!paths.length) reason = 'No recognized exact patch path.';
      else if (
        input.agent_type &&
        /mg_(?:evidence|quality_reader)/.test(input.agent_type)
      )
        reason = 'Evidence agents are read-only.';
      else {
        assertIdentity(root, state);
        assertScope(root, state);
        const outside = paths.filter((p) => !state.scope.includes(p));
        if (outside.length)
          reason = 'Patch outside registered scope: ' + outside.join(', ');
      }
    } else if (/^(?:Bash|exec_command|shell_command)$/i.test(name)) {
      reason = prohibitedCommand(String(input.tool_input?.command || ''));
    } else if (
      /^mcp__.*(?:__|_)(?:deploy|publish|release|push|commit|merge|create_pull_request|create_branch|delete_branch|apply_migration|execute_sql|upload|delete_file|write_file|edit_file|update_file|create_file|update_issue|create_issue)(?:_|$)/i.test(
        name,
      )
    )
      reason = 'Recognized remote or alternative mutation is reserved.';
    if (reason) {
      observation(root, 'PRETOOL_DENIED');
      output(deny(reason));
    } else output({});
  } else if (event === 'Stop') {
    const state = ticket && getTicket(root, ticket);
    if (ticket && state) markHook(root, ticket, event);
    if (!state) {
      output({
        systemMessage:
          'MG: hook ticket unavailable; explicit verification is required for edits.',
      });
    } else {
      const current = snapshot(root);
      const dirty = changed(state.baseline, current);
      const message = String(input.last_assistant_message || '');
      const statuses = [
        ...message
          .replace(/\*\*/g, '')
          .matchAll(/^\s*Status\s*:\s*(COMPLETE|BLOCKED)\s*$/gim),
      ].map((m) => m[1].toUpperCase());
      const complete = statuses.length === 1 && statuses[0] === 'COMPLETE';
      const blocked = statuses.length === 1 && statuses[0] === 'BLOCKED';
      const fresh = freshReceipt(root, state, current);
      const headings = [
        'Scope:',
        'Implemented:',
        'Quality:',
        'Files over 300 LOC:',
        'Build (Angular tasks only):',
        'Other verification:',
        'Risks / blockers:',
        'Task-requested notes:',
      ];
      const plain = message.replace(/\*\*/g, '');
      const report =
        /^AGENTS\.md: read and applied\s*$/m.test(plain) &&
        /^Implementation: complete\s*$/im.test(plain) &&
        headings.every((h) => plain.includes(h)) &&
        headings.every(
          (h, i) =>
            i === 0 || plain.indexOf(h) > plain.indexOf(headings[i - 1]),
        );
      const issue =
        (dirty.length || state.scope?.length) &&
        !blocked &&
        (!complete ||
          !fresh ||
          !report ||
          !hasCompactReceipt(plain, state.receipt, fresh));
      if (issue && !input.stop_hook_active) {
        observation(root, 'DELIVERY_MISSING_OR_STALE');
        output(
          block(
            'Missing fixed report or actual compact fresh PASS receipt inline. If already fresh, only read receipt and include it; do not rerun verify or export a file. Run missing required checks only. Report actual Status: COMPLETE or Status: BLOCKED. Do not retry endlessly.',
          ),
        );
      } else if (issue)
        output({
          systemMessage:
            'MG: delivery not verified after one continuation; do not treat as accepted.',
        });
      else output({});
    }
  } else output({});
} catch (e) {
  if (root) {
    try {
      observation(root, 'HOOK_ERROR');
    } catch {}
  }
  if (input?.hook_event_name === 'PreToolUse') output(deny(e.message));
  else if (input?.hook_event_name === 'Stop' && !input.stop_hook_active)
    output(
      block(
        'Hook could not verify: ' +
          e.message +
          '. Report BLOCKED if required verification is unavailable.',
      ),
    );
  else output({ systemMessage: 'MG hook not verified: ' + e.message });
}

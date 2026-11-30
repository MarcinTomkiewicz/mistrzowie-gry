import {
  CONFIGURATION_MODES,
  CONTRACT_FAMILY_KEY,
  isContractConfiguration,
  isContractFamilyLabel,
  isContractLabel,
  isContractPages,
  trimContractFamilyLabel,
} from "../../../src/app/core/types/contract-template-configuration.ts";

import { DocumentRequestError } from "../_shared/document-api.ts";
import {
  readEnum,
  readObject,
  readSingleFile,
  readUuid,
} from "../_shared/document-request.ts";
import { TEMPLATE_ARTIFACT_TYPES } from "./contracts.ts";

export function parseJsonRequest(value: unknown) {
  const source = readObject(value);
  const action = source["action"];
  switch (action) {
    case "listTemplates":
    case "listFamilies":
      requireKeys(source, []);
      return { action } as const;
    case "createFamily": {
      requireKeys(source, ["family", "label"]);
      const label = source["label"];
      if (!isContractLabel(label)) throw new DocumentRequestError();
      return {
        action,
        args: { p_family: readFamily(source["family"]), p_label: label },
      } as const;
    }
    case "renameFamily":
      requireKeys(source, [...FAMILY_EXPECTATION_KEYS, "label"]);
      return {
        action,
        args: {
          ...readFamilyExpectation(source),
          p_label: readFamilyLabel(source["label"]),
        },
      } as const;
    case "deleteFamily":
      requireKeys(source, FAMILY_EXPECTATION_KEYS);
      return { action, args: readFamilyExpectation(source) } as const;
    case "getTemplateConfiguration":
      requireKeys(source, ["template_id", "mode"]);
      return {
        action,
        args: {
          p_template_id: readUuid(source["template_id"]).toLowerCase(),
          p_mode: readEnum(source["mode"], CONFIGURATION_MODES),
        },
      } as const;
    case "saveTemplateConfiguration": {
      requireKeys(source, [...REVISION_KEYS, "configuration"]);
      const configuration = source["configuration"];
      if (!isContractConfiguration(configuration)) {
        throw new DocumentRequestError();
      }
      return {
        action,
        args: { ...readRevisionArgs(source), p_configuration: configuration },
      } as const;
    }
    case "copyTemplateConfiguration": {
      requireKeys(source, [
        ...REVISION_KEYS,
        "source_template_id",
        "source_revision",
        "pages",
      ]);
      const pages = source["pages"];
      if (!isContractPages(pages)) throw new DocumentRequestError();
      return {
        action,
        args: {
          ...readRevisionArgs(source),
          p_source_template_id: readUuid(source["source_template_id"])
            .toLowerCase(),
          p_source_revision: readRevision(source["source_revision"]),
          p_pages: pages,
        },
      } as const;
    }
    case "approveTemplate": {
      requireKeys(source, [...REVISION_KEYS, "confirm_preview"]);
      const confirmed = source["confirm_preview"];
      if (typeof confirmed !== "boolean") throw new DocumentRequestError();
      return {
        action,
        args: { ...readRevisionArgs(source), p_confirm_preview: confirmed },
      } as const;
    }
    case "reassignTemplate":
      requireKeys(source, [
        ...REVISION_KEYS,
        "expected_family",
        "target_family",
        "target_family_id",
      ]);
      return {
        action,
        args: {
          ...readRevisionArgs(source),
          p_expected_family: readFamily(source["expected_family"]),
          p_target_family: readFamily(source["target_family"]),
          p_target_family_id: readUuid(source["target_family_id"])
            .toLowerCase(),
        },
      } as const;
    case "deleteTemplate": {
      const confirmActive = source["confirm_active"];
      if (
        typeof confirmActive !== "boolean" || Object.keys(source).length !== 3
      ) {
        throw new DocumentRequestError();
      }
      return {
        action,
        templateId: readUuid(source["template_id"]).toLowerCase(),
        confirmActive,
      } as const;
    }
    case "getDownloadUrl":
      requireKeys(source, ["artifact_type", "artifact_id"]);
      return {
        action,
        artifactType: readEnum(
          source["artifact_type"],
          TEMPLATE_ARTIFACT_TYPES,
        ),
        artifactId: readUuid(source["artifact_id"]).toLowerCase(),
      } as const;
    default:
      throw new DocumentRequestError();
  }
}

export function parseTemplateUploadRequest(form: FormData) {
  if (
    form.get("action") !== "uploadTemplate" || [...form.keys()].length !== 4
  ) {
    throw new DocumentRequestError();
  }
  return {
    file: readSingleFile(form, "file"),
    family: readFamily(form.get("family")),
    expectedFamilyId: readUuid(form.get("expected_family_id")).toLowerCase(),
  };
}

const REVISION_KEYS = [
  "template_id",
  "pdf_sha256",
  "expected_revision",
] as const;
const FAMILY_EXPECTATION_KEYS = [
  "family",
  "expected_family_id",
  "expected_label",
] as const;

function requireKeys(
  source: Record<string, unknown>,
  keys: readonly string[],
): void {
  if (
    Object.keys(source).length !== keys.length + 1 ||
    !keys.every((key) => Object.hasOwn(source, key))
  ) {
    throw new DocumentRequestError();
  }
}

function readRevisionArgs(source: Record<string, unknown>) {
  const sha = source["pdf_sha256"];
  if (typeof sha !== "string" || !/^[a-f0-9]{64}$/.test(sha)) {
    throw new DocumentRequestError();
  }
  return {
    p_template_id: readUuid(source["template_id"]).toLowerCase(),
    p_pdf_sha256: sha,
    p_expected_revision: readRevision(source["expected_revision"]),
  };
}

function readRevision(value: unknown): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) {
    throw new DocumentRequestError();
  }
  return value;
}

function readFamily(value: unknown): string {
  if (typeof value !== "string" || !CONTRACT_FAMILY_KEY.test(value)) {
    throw new DocumentRequestError();
  }
  return value;
}

function readFamilyExpectation(source: Record<string, unknown>) {
  return {
    p_family: readFamily(source["family"]),
    p_expected_family_id: readUuid(source["expected_family_id"]).toLowerCase(),
    p_expected_label: readFamilyLabel(source["expected_label"]),
  };
}

function readFamilyLabel(value: unknown): string {
  if (typeof value !== "string") throw new DocumentRequestError();
  const label = trimContractFamilyLabel(value);
  if (!isContractFamilyLabel(label)) throw new DocumentRequestError();
  return label;
}

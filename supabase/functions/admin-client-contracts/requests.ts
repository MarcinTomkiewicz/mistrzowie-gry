import { CONTRACT_FAMILY_KEY, CONTRACT_PDF_SHA256 } from "../../../src/app/core/configs/client-contracts.config.ts";
import {
  exactKeys,
  isContractConfiguration,
  isContractFamilyLabel,
  isContractLabel,
  isContractPages,
  trimContractFamilyLabel,
} from "../../../src/app/core/domain/client-contracts/contract-template-validation.ts";
import { CONTRACT_TEMPLATE_ARTIFACTS } from "../../../src/app/core/types/contract-template.ts";
import { CONFIGURATION_MODES } from "../../../src/app/core/types/contract-template-configuration.ts";
import { CONTRACT_PARTY_KINDS, type ContractAgreementMetadata } from "../../../src/app/core/types/contract-agreement.ts";

import { DocumentRequestError } from "../_shared/document-api.ts";
import {
  readEnum,
  readObject,
  readSingleFile,
  readText,
  readUuid,
} from "../_shared/document-request.ts";

export function parseJsonRequest(value: unknown) {
  const source = readObject(value);
  const action = source["action"];
  switch (action) {
    case "listTemplates":
    case "listFamilies":
    case "listCounterparties":
      requireKeys(source, []);
      return { action } as const;
    case "getAgreementFilename":
      requireKeys(source, ["party_label"]);
      return { action, args: { p_party_label: readChecked(source["party_label"], isContractLabel) } } as const;
    case "createFamily":
      requireKeys(source, ["family", "label"]);
      return {
        action,
        args: { p_family: readFamily(source["family"]), p_label: readChecked(source["label"], isContractLabel) },
      } as const;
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
          p_template_id: readId(source["template_id"]),
          p_mode: readEnum(source["mode"], CONFIGURATION_MODES),
        },
      } as const;
    case "saveTemplateConfiguration":
      requireKeys(source, [...REVISION_KEYS, "configuration"]);
      return {
        action,
        args: { ...readRevisionArgs(source), p_configuration: readChecked(source["configuration"], isContractConfiguration) },
      } as const;
    case "copyTemplateConfiguration":
      requireKeys(source, [
        ...REVISION_KEYS,
        "source_template_id",
        "source_revision",
        "pages",
      ]);
      return {
        action,
        args: {
          ...readRevisionArgs(source),
          p_source_template_id: readId(source["source_template_id"]),
          p_source_revision: readRevision(source["source_revision"]),
          p_pages: readChecked(source["pages"], isContractPages),
        },
      } as const;
    case "approveTemplate":
      requireKeys(source, [...REVISION_KEYS, "confirm_preview"]);
      return {
        action,
        args: { ...readRevisionArgs(source), p_confirm_preview: readBoolean(source["confirm_preview"]) },
      } as const;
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
          p_target_family_id: readId(source["target_family_id"]),
        },
      } as const;
    case "deleteTemplate":
      requireKeys(source, ["template_id", "confirm_active"]);
      return {
        action,
        templateId: readId(source["template_id"]),
        confirmActive: readBoolean(source["confirm_active"]),
      } as const;
    case "getDownloadUrl":
      requireKeys(source, ["artifact_type", "artifact_id"]);
      return {
        action,
        artifactType: readEnum(
          source["artifact_type"],
          CONTRACT_TEMPLATE_ARTIFACTS,
        ),
        artifactId: readId(source["artifact_id"]),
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
    expectedFamilyId: readId(form.get("expected_family_id")),
  };
}

export function parseAgreementUploadRequest(form: FormData): {
  file: File;
  metadata: ContractAgreementMetadata;
} {
  const keys = [
    "action", "file", "template_id", "counterparty_id", "party_kind", "party_label", "party_email",
    "session_reservation_id", "customer_entitlement_id", "staffing_realization_id",
  ];
  if ([...form.keys()].length !== keys.length || keys.some((key) => form.getAll(key).length !== 1)) {
    throw new DocumentRequestError();
  }
  const sessionReservationId = readNullableId(form.get("session_reservation_id"));
  const customerEntitlementId = readNullableId(form.get("customer_entitlement_id"));
  const staffingRealizationId = readNullableId(form.get("staffing_realization_id"));
  if ([sessionReservationId, customerEntitlementId, staffingRealizationId].filter(Boolean).length > 1) {
    throw new DocumentRequestError();
  }
  const email = form.get("party_email");
  return {
    file: readSingleFile(form, "file"),
    metadata: {
      template_id: readId(form.get("template_id")),
      counterparty_id: readNullableId(form.get("counterparty_id")),
      party_kind: readEnum(form.get("party_kind"), CONTRACT_PARTY_KINDS),
      party_label: readChecked(form.get("party_label"), isContractLabel),
      party_email: email === "" ? null : readText(email),
      session_reservation_id: sessionReservationId,
      customer_entitlement_id: customerEntitlementId,
      staffing_realization_id: staffingRealizationId,
    },
  };
}

function readNullableId(value: FormDataEntryValue | null): string | null {
  return value === "" ? null : readId(value);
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
  if (!exactKeys(source, ["action", ...keys])) throw new DocumentRequestError();
}

function readRevisionArgs(source: Record<string, unknown>) {
  const sha = source["pdf_sha256"];
  if (typeof sha !== "string" || !CONTRACT_PDF_SHA256.test(sha)) {
    throw new DocumentRequestError();
  }
  return {
    p_template_id: readId(source["template_id"]),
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
    p_expected_family_id: readId(source["expected_family_id"]),
    p_expected_label: readFamilyLabel(source["expected_label"]),
  };
}

function readFamilyLabel(value: unknown): string {
  if (typeof value !== "string") throw new DocumentRequestError();
  return readChecked(trimContractFamilyLabel(value), isContractFamilyLabel);
}

function readChecked<T>(value: unknown, valid: (value: unknown) => value is T): T {
  if (!valid(value)) throw new DocumentRequestError();
  return value;
}

function readBoolean(value: unknown): boolean {
  if (typeof value !== "boolean") throw new DocumentRequestError();
  return value;
}

function readId(value: unknown): string {
  return readUuid(value).toLowerCase();
}

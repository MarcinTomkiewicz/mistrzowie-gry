import { CONTRACT_FAMILY_KEY, CONTRACT_PDF_SHA256 } from "../../../src/app/core/configs/client-contracts.config.ts";
import { contractFamilyMode } from "../../../src/app/core/domain/client-contracts/contract-families.ts";
import {
  isContractConfiguration,
  isContractFamilyLabel,
  isContractLabel,
  isContractPages,
  trimContractFamilyLabel,
} from "../../../src/app/core/domain/client-contracts/contract-template-validation.ts";
import { exactKeys } from "../../../src/app/core/utils/is-record.ts";
import { CONFIGURATION_MODES } from "../../../src/app/core/types/contract-template-configuration.ts";
import { isAgreementFilename, isAgreementUpload, isSignedAgreementUpload } from "../../../src/app/core/domain/client-contracts/contract-agreement-validation.ts";
import { CONTRACT_ARTIFACTS, type ContractPdfUpload } from "../../../src/app/core/types/contract-agreement.ts";

import { DocumentRequestError } from "../_shared/document-api.ts";
import {
  readEnum,
  readObject,
  readSingleFile,
  readUuid,
} from "../_shared/document-request.ts";

export function parseJsonRequest(value: unknown) {
  const source = readObject(value);
  const action = source["action"];
  switch (action) {
    case "listTemplates":
    case "listAgreements":
    case "listFamilies":
    case "listFamilyContexts":
    case "listCounterparties":
      requireKeys(source, []);
      return { action } as const;
    case "saveFamilyContext": {
      requireKeys(source, [
        "family_id", "expected_revision", "expected_catalog_revision", "category_id", "allow_category_only", "product_ids",
      ]);
      const categoryId = source["category_id"] === null ? null : readId(source["category_id"]);
      const allowCategoryOnly = readBoolean(source["allow_category_only"]);
      const products = source["product_ids"];
      if (!Array.isArray(products)) throw new DocumentRequestError();
      const productIds = products.map(readId);
      if (new Set(productIds).size !== productIds.length || !contractFamilyMode(categoryId, allowCategoryOnly, productIds.length)) {
        throw new DocumentRequestError();
      }
      return {
        action,
        args: {
          p_family_id: readId(source["family_id"]),
          p_expected_revision: readRevision(source["expected_revision"]),
          p_expected_catalog_revision: readRevision(source["expected_catalog_revision"]),
          p_category_id: categoryId,
          p_allow_category_only: allowCategoryOnly,
          p_product_ids: productIds,
        },
      } as const;
    }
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
          CONTRACT_ARTIFACTS,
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

export function parseAgreementUploadRequest(form: FormData): { file: File; upload: ContractPdfUpload } {
  const action = readEnum(form.get("action"), ["saveAgreement", "saveSignedAgreement"]);
  const keys = ["action", "file", "operation"];
  const operation = form.get("operation");
  const file = readSingleFile(form, "file");
  if ([...form.keys()].length !== keys.length ||
    keys.some((key) => form.getAll(key).length !== 1) || typeof operation !== "string" ||
    !isAgreementFilename(file.name)) throw new DocumentRequestError();
  let parsed: unknown;
  try {
    parsed = JSON.parse(operation);
  } catch {
    throw new DocumentRequestError();
  }
  const upload: ContractPdfUpload = action === "saveSignedAgreement"
    ? { kind: "signed", operation: readChecked(parsed, isSignedAgreementUpload) }
    : { kind: "agreement", operation: readChecked(parsed, isAgreementUpload) };
  return { file, upload };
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

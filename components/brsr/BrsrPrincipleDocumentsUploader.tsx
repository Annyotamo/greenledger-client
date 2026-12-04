"use client";

import { useMemo, useRef, useState, type DragEvent } from "react";
import { MaterialIcon } from "@/components/icons/MaterialIcon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { uploadBrsrDocument } from "@/lib/brsr/api";
import {
    BRSR_ALLOWED_FILE_ACCEPT,
    BRSR_DEFAULT_EVIDENCE_TYPE,
    BRSR_MAX_DOCUMENTS_PER_SECTION,
    extractBrsrDocumentLabel,
    formatBrsrApiError,
    getBrsrDownloadUrl,
    getBrsrPreviewUrl,
    isTenantVaultUrl,
    normalizeBrsrDocuments,
    normalizeBrsrEvidenceType,
    validateBrsrDocumentFile,
    validateBrsrDocumentUrl,
} from "@/lib/brsr/documents";
import { useBrsrEvidenceTypes } from "@/lib/brsr/hooks";
import {
    BRSR_EVIDENCE_TYPES,
    type BRSRDocumentItem,
    type BRSREvidenceType,
} from "@/lib/brsr/types";
import { cn } from "@/lib/utils/cn";

export interface BrsrPrincipleDocumentsUploaderProps {
    value: BRSRDocumentItem[];
    onChange: (items: BRSRDocumentItem[]) => void;
    folder: string;
    evidenceTypes?: BRSREvidenceType[];
    readOnly?: boolean;
    readOnlyReason?: string | null;
    title?: string;
    description?: string;
    hasUnsavedChanges?: boolean;
}

interface EvidenceTypeSelectProps {
    value: BRSREvidenceType;
    options: readonly BRSREvidenceType[];
    onChange: (next: BRSREvidenceType) => void;
    disabled?: boolean;
    ariaLabel: string;
    className?: string;
}

function EvidenceTypeSelect({
    value,
    options,
    onChange,
    disabled = false,
    ariaLabel,
    className,
}: EvidenceTypeSelectProps) {
    const resolvedOptions = options.includes(value) ? options : [value, ...options];

    return (
        <select
            aria-label={ariaLabel}
            value={value}
            disabled={disabled}
            onChange={(e) => onChange(normalizeBrsrEvidenceType(e.target.value))}
            className={cn(
                "h-7.5 rounded-md border border-outline-variant bg-surface-container-lowest px-2 text-[11px] font-medium text-on-surface outline-none transition-colors focus:border-primary disabled:cursor-not-allowed disabled:opacity-65",
                className,
            )}>
            {resolvedOptions.map((option) => (
                <option key={option} value={option}>
                    {option}
                </option>
            ))}
        </select>
    );
}

export function BrsrPrincipleDocumentsUploader({
    value,
    onChange,
    folder,
    evidenceTypes: propEvidenceTypes,
    readOnly = false,
    readOnlyReason = null,
    title = "Supporting Documents & Evidence",
    description = "Upload PDF, image, or Excel evidence (max 10 MB each, up to 50 items) and assign an Evidence Type. Attached documents render as numbered, categorized links in the statutory BRSR PDF.",
    hasUnsavedChanges = false,
}: BrsrPrincipleDocumentsUploaderProps) {
    const evidenceTypesQuery = useBrsrEvidenceTypes(!propEvidenceTypes?.length);
    const availableEvidenceTypes = useMemo<readonly BRSREvidenceType[]>(() => {
        if (propEvidenceTypes && propEvidenceTypes.length > 0) return propEvidenceTypes;
        if (evidenceTypesQuery.data && evidenceTypesQuery.data.length > 0) return evidenceTypesQuery.data;
        return BRSR_EVIDENCE_TYPES;
    }, [propEvidenceTypes, evidenceTypesQuery.data]);

    const documents = normalizeBrsrDocuments(value);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const [defaultEvidenceType, setDefaultEvidenceType] = useState<BRSREvidenceType>(
        BRSR_DEFAULT_EVIDENCE_TYPE,
    );
    const [isDragging, setIsDragging] = useState(false);
    const [uploadProgress, setUploadProgress] = useState<{ current: number; total: number; fileName: string } | null>(null);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    const [showUrlInput, setShowUrlInput] = useState(false);
    const [externalUrl, setExternalUrl] = useState("");
    const [urlError, setUrlError] = useState<string | null>(null);

    const isAtLimit = documents.length >= BRSR_MAX_DOCUMENTS_PER_SECTION;
    const isUploading = uploadProgress !== null;

    const handleFiles = async (fileList: FileList | File[]) => {
        if (readOnly || isUploading) return;
        setErrorMessage(null);

        const files = Array.from(fileList);
        if (files.length === 0) return;

        const remainingSlots = BRSR_MAX_DOCUMENTS_PER_SECTION - documents.length;
        if (remainingSlots <= 0) {
            setErrorMessage(`Maximum limit of ${BRSR_MAX_DOCUMENTS_PER_SECTION} documents reached for this section.`);
            return;
        }

        const filesToProcess = files.slice(0, remainingSlots);
        const skippedForLimit = files.length - filesToProcess.length;

        const validationErrors: string[] = [];
        const validFiles: File[] = [];

        for (const file of filesToProcess) {
            const check = validateBrsrDocumentFile(file);
            if (!check.valid && check.error) {
                validationErrors.push(check.error);
            } else {
                validFiles.push(file);
            }
        }

        if (skippedForLimit > 0) {
            validationErrors.push(
                `${skippedForLimit} file(s) skipped because each section is limited to ${BRSR_MAX_DOCUMENTS_PER_SECTION} documents.`,
            );
        }

        if (validFiles.length === 0) {
            setErrorMessage(validationErrors.join(" "));
            return;
        }

        let nextDocs = [...documents];
        const uploadFailures: string[] = [...validationErrors];

        for (let i = 0; i < validFiles.length; i++) {
            const file = validFiles[i];
            setUploadProgress({ current: i + 1, total: validFiles.length, fileName: file.name });
            try {
                const uploaded = await uploadBrsrDocument(file, folder);
                const resolvedUrl = uploaded.url || uploaded.view_url;
                if (!resolvedUrl) {
                    uploadFailures.push(`"${file.name}" uploaded but no file URL was returned.`);
                    continue;
                }
                nextDocs = normalizeBrsrDocuments([
                    ...nextDocs,
                    { url: resolvedUrl, evidence_type: defaultEvidenceType },
                ]);
                onChange(nextDocs);
            } catch (err) {
                uploadFailures.push(`"${file.name}": ${formatBrsrApiError(err, "Upload failed.")}`);
            }
        }

        setUploadProgress(null);
        if (fileInputRef.current) {
            fileInputRef.current.value = "";
        }
        if (uploadFailures.length > 0) {
            setErrorMessage(uploadFailures.join(" "));
        }
    };

    const handleAttachExternalUrl = () => {
        if (readOnly) return;
        setUrlError(null);
        setErrorMessage(null);

        if (isAtLimit) {
            setUrlError(`Maximum limit of ${BRSR_MAX_DOCUMENTS_PER_SECTION} documents reached.`);
            return;
        }

        const validation = validateBrsrDocumentUrl(externalUrl);
        if (!validation.valid || !validation.normalized) {
            setUrlError(validation.error || "Invalid URL.");
            return;
        }

        const normalizedUrl = validation.normalized;
        const alreadyExists = documents.some(
            (doc) => doc.url === normalizedUrl && doc.evidence_type === defaultEvidenceType,
        );
        if (alreadyExists) {
            setUrlError("This document URL with the selected evidence type is already attached.");
            return;
        }

        onChange(
            normalizeBrsrDocuments([
                ...documents,
                { url: normalizedUrl, evidence_type: defaultEvidenceType },
            ]),
        );
        setExternalUrl("");
        setShowUrlInput(false);
    };

    const handleEvidenceTypeChange = (targetIndex: number, nextType: BRSREvidenceType) => {
        if (readOnly) return;
        setErrorMessage(null);

        const targetDoc = documents[targetIndex];
        if (!targetDoc || targetDoc.evidence_type === nextType) return;

        const duplicateExists = documents.some(
            (doc, idx) =>
                idx !== targetIndex &&
                doc.url === targetDoc.url &&
                doc.evidence_type === nextType,
        );
        if (duplicateExists) {
            setErrorMessage(
                `An attachment with the same URL and evidence type "${nextType}" already exists.`,
            );
            return;
        }

        const updated = documents.map((doc, idx) =>
            idx === targetIndex ? { ...doc, evidence_type: nextType } : doc,
        );
        onChange(normalizeBrsrDocuments(updated));
    };

    const handleRemove = (targetIndex: number) => {
        if (readOnly) return;
        setErrorMessage(null);
        onChange(documents.filter((_, idx) => idx !== targetIndex));
    };

    const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        e.stopPropagation();
        if (!readOnly && !isUploading && !isAtLimit) {
            setIsDragging(true);
        }
    };

    const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(false);
    };

    const handleDrop = (e: DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(false);
        if (readOnly || isUploading || isAtLimit) return;
        if (e.dataTransfer.files?.length) {
            void handleFiles(e.dataTransfer.files);
        }
    };

    return (
        <div className="rounded-lg border border-outline-variant/80 bg-surface-container-low/50 p-4 space-y-3 font-sans">
            {/* Header Row */}
            <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-0.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                        <MaterialIcon name="attach_file" size="sm" className="text-primary shrink-0" />
                        <h4 className="text-xs font-bold text-primary uppercase tracking-wider font-display">
                            {title}
                        </h4>
                        <Badge variant="neutral" size="sm" className="font-mono text-[10px] tabular-nums">
                            {documents.length} / {BRSR_MAX_DOCUMENTS_PER_SECTION}
                        </Badge>
                        {hasUnsavedChanges && !readOnly && (
                            <span className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                                <MaterialIcon name="schedule" size="xs" />
                                Unsaved changes — save to include in PDF
                            </span>
                        )}
                    </div>
                    <p className="text-[11px] text-on-surface-variant leading-relaxed">{description}</p>
                </div>

                {!readOnly && !isAtLimit && (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <div className="flex items-center gap-1.5 rounded-md border border-outline-variant bg-surface-container-lowest px-2 py-1">
                            <span className="text-[10px] font-semibold uppercase tracking-wide text-on-surface-variant">
                                Evidence Type:
                            </span>
                            <EvidenceTypeSelect
                                ariaLabel="Default evidence type for new uploads"
                                value={defaultEvidenceType}
                                options={availableEvidenceTypes}
                                onChange={setDefaultEvidenceType}
                                disabled={isUploading}
                                className="h-6 border-0 bg-transparent px-1 text-[11px] font-semibold text-primary max-w-[210px]"
                            />
                        </div>
                        <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => {
                                setShowUrlInput((prev) => !prev);
                                setUrlError(null);
                            }}
                            className="text-xs gap-1 shrink-0">
                            <MaterialIcon name={showUrlInput ? "close" : "add_link"} size="xs" />
                            <span>{showUrlInput ? "Cancel URL" : "Attach URL"}</span>
                        </Button>
                    </div>
                )}
            </div>

            {/* Read-only lock/RBAC banner */}
            {readOnly && readOnlyReason && (
                <div className="flex items-center gap-2 rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-2 text-[11px] text-on-surface-variant">
                    <MaterialIcon name="lock" size="xs" className="text-on-surface-variant shrink-0" />
                    <span>{readOnlyReason}</span>
                </div>
            )}

            {/* Optional External URL Entry */}
            {showUrlInput && !readOnly && (
                <div className="rounded-lg border border-outline-variant bg-surface-container-lowest p-3 space-y-2">
                    <label className="block text-[11px] font-semibold text-on-surface">
                        Attach Verified Document URL (http/https) • Category:{" "}
                        <span className="text-primary">{defaultEvidenceType}</span>
                    </label>
                    <div className="flex flex-col sm:flex-row gap-2">
                        <Input
                            type="url"
                            value={externalUrl}
                            onChange={(e) => {
                                setExternalUrl(e.target.value);
                                if (urlError) setUrlError(null);
                            }}
                            onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                    e.preventDefault();
                                    handleAttachExternalUrl();
                                }
                            }}
                            placeholder="https://example.com/policies/code-of-conduct.pdf"
                            className="text-xs font-mono h-8.5 flex-1"
                        />
                        <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            onClick={handleAttachExternalUrl}
                            className="text-xs shrink-0">
                            Add Link
                        </Button>
                    </div>
                    {urlError && (
                        <p className="flex items-center gap-1 text-[11px] font-medium text-error">
                            <MaterialIcon name="error" size="xs" />
                            <span>{urlError}</span>
                        </p>
                    )}
                </div>
            )}

            {/* Dropzone & Multi-file Uploader */}
            {!readOnly && (
                <div>
                    <input
                        ref={fileInputRef}
                        type="file"
                        multiple
                        accept={BRSR_ALLOWED_FILE_ACCEPT}
                        onChange={(e) => {
                            if (e.target.files?.length) {
                                void handleFiles(e.target.files);
                            }
                        }}
                        className="hidden"
                    />
                    <div
                        role="button"
                        tabIndex={isUploading || isAtLimit ? -1 : 0}
                        onDragOver={handleDragOver}
                        onDragLeave={handleDragLeave}
                        onDrop={handleDrop}
                        onClick={() => {
                            if (!isUploading && !isAtLimit) {
                                fileInputRef.current?.click();
                            }
                        }}
                        onKeyDown={(e) => {
                            if ((e.key === "Enter" || e.key === " ") && !isUploading && !isAtLimit) {
                                e.preventDefault();
                                fileInputRef.current?.click();
                            }
                        }}
                        className={cn(
                            "flex flex-col sm:flex-row items-center justify-between gap-3 rounded-lg border border-dashed px-4 py-3 text-xs transition-colors",
                            isDragging
                                ? "border-primary bg-primary/5 text-primary"
                                : "border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:border-primary/60 hover:bg-surface-container-low",
                            (isUploading || isAtLimit) ? "opacity-60 cursor-not-allowed" : "cursor-pointer",
                        )}>
                        <div className="flex items-center gap-2.5 min-w-0">
                            {isUploading ? (
                                <div className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                            ) : (
                                <MaterialIcon name="cloud_upload" size="md" className="text-primary shrink-0" />
                            )}
                            <div className="min-w-0">
                                {uploadProgress ? (
                                    <p className="font-semibold text-primary truncate">
                                        Uploading {uploadProgress.current} of {uploadProgress.total}: {uploadProgress.fileName}
                                    </p>
                                ) : isAtLimit ? (
                                    <p className="font-semibold text-on-surface-variant">
                                        Maximum of {BRSR_MAX_DOCUMENTS_PER_SECTION} documents attached. Remove one to upload another.
                                    </p>
                                ) : (
                                    <>
                                        <p className="font-semibold text-primary">
                                            Drop supporting files here or click to browse
                                        </p>
                                        <p className="text-[11px] text-on-surface-variant">
                                            PDF, PNG, JPG, XLSX, XLS • Max 10 MB per file • Default:{" "}
                                            <span className="font-semibold text-on-surface">{defaultEvidenceType}</span> • Folder:{" "}
                                            <span className="font-mono">{folder}</span>
                                        </p>
                                    </>
                                )}
                            </div>
                        </div>
                        {!isUploading && !isAtLimit && (
                            <span className="rounded-md border border-outline-variant bg-surface-container-low px-2.5 py-1 text-[11px] font-semibold text-primary shrink-0">
                                Select Files
                            </span>
                        )}
                    </div>
                </div>
            )}

            {/* Inline Upload/Validation Error */}
            {errorMessage && (
                <div
                    role="alert"
                    className="flex items-start justify-between gap-2 rounded-lg border border-error/30 bg-error-container/20 px-3 py-2 text-[11px] text-error">
                    <div className="flex items-start gap-1.5">
                        <MaterialIcon name="error" size="xs" className="mt-0.5 shrink-0" />
                        <span>{errorMessage}</span>
                    </div>
                    <button
                        type="button"
                        onClick={() => setErrorMessage(null)}
                        className="font-semibold underline shrink-0 cursor-pointer">
                        Dismiss
                    </button>
                </div>
            )}

            {/* Attached Documents List */}
            {documents.length > 0 ? (
                <ul className="space-y-2">
                    {documents.map((doc, idx) => {
                        const isVault = isTenantVaultUrl(doc.url);
                        const label = extractBrsrDocumentLabel(doc.url, idx);
                        const previewUrl = getBrsrPreviewUrl(doc.url);
                        const downloadUrl = getBrsrDownloadUrl(doc.url);

                        return (
                            <li
                                key={`${doc.url}::${doc.evidence_type}`}
                                className="flex flex-col gap-2 rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-2.5 lg:flex-row lg:items-center lg:justify-between">
                                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-surface-container font-mono text-[11px] font-bold text-primary tabular-nums">
                                        {idx + 1}
                                    </span>
                                    <MaterialIcon
                                        name={isVault ? "description" : "link"}
                                        size="sm"
                                        className={cn("shrink-0", isVault ? "text-secondary" : "text-on-surface-variant")}
                                    />
                                    <div className="min-w-0 flex-1">
                                        <div className="flex flex-wrap items-center gap-1.5">
                                            <span className="text-xs font-semibold text-primary truncate">{label}</span>
                                            <Badge variant={isVault ? "active" : "neutral"} size="sm" className="text-[9px] py-0 px-1.5">
                                                {isVault ? "S3 Vault" : "External"}
                                            </Badge>
                                        </div>
                                        <p className="font-mono text-[10px] text-on-surface-variant truncate max-w-md" title={doc.url}>
                                            {doc.url}
                                        </p>
                                    </div>
                                </div>

                                <div className="flex flex-wrap items-center justify-end gap-2 shrink-0">
                                    <div className="flex items-center gap-1.5">
                                        <span className="text-[10px] font-semibold uppercase tracking-wide text-on-surface-variant">
                                            Evidence type:
                                        </span>
                                        {readOnly ? (
                                            <Badge variant="neutral" size="sm" className="text-[10px]">
                                                {doc.evidence_type}
                                            </Badge>
                                        ) : (
                                            <EvidenceTypeSelect
                                                ariaLabel={`Evidence type for ${label}`}
                                                value={doc.evidence_type}
                                                options={availableEvidenceTypes}
                                                onChange={(nextType) => handleEvidenceTypeChange(idx, nextType)}
                                                className="max-w-[230px]"
                                            />
                                        )}
                                    </div>

                                    <div className="flex items-center gap-1.5">
                                        <a
                                            href={previewUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex items-center gap-1 rounded-md border border-outline-variant bg-surface-container-lowest px-2 py-1 text-[11px] font-medium text-on-surface hover:bg-surface-container-high transition-colors"
                                            title="Preview document in new tab">
                                            <MaterialIcon name="visibility" size="xs" />
                                            <span>Preview</span>
                                        </a>
                                        <a
                                            href={downloadUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex items-center gap-1 rounded-md border border-outline-variant bg-surface-container-lowest px-2 py-1 text-[11px] font-medium text-on-surface hover:bg-surface-container-high transition-colors"
                                            title="Download document">
                                            <MaterialIcon name="download" size="xs" />
                                            <span>Download</span>
                                        </a>
                                        {!readOnly && (
                                            <button
                                                type="button"
                                                onClick={() => handleRemove(idx)}
                                                className="inline-flex items-center gap-1 rounded-md border border-error/25 bg-error-container/15 px-2 py-1 text-[11px] font-medium text-error hover:bg-error-container/30 transition-colors cursor-pointer"
                                                title="Remove attachment (saved on next Save)">
                                                <MaterialIcon name="delete" size="xs" />
                                                <span>Remove</span>
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </li>
                        );
                    })}
                </ul>
            ) : (
                <p className="text-[11px] text-on-surface-variant/80 italic">
                    No supporting documents attached yet.
                </p>
            )}
        </div>
    );
}

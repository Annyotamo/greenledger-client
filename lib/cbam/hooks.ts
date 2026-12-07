"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { usePermission } from "@/lib/rbac/hooks";
import type { ApiRequestError } from "@/lib/utils/error";
import { useCbamStore } from "@/stores/cbam-store";
import {
    activateCbamInstallation,
    bulkSaveCbamProducts,
    bulkSaveCbamSourceStreams,
    bulkUpdateCbamPrecursorsData,
    bulkUpdateCbamProcessesData,
    calculateCbamCemsPreview,
    calculateCbamPreview,
    createCbamCemsSource,
    createCbamInstallation,
    createCbamProduct,
    createCbamSourceStream,
    deleteCbamCemsSource,
    deleteCbamInstallation,
    deleteCbamProduct,
    deleteCbamSourceStream,
    downloadCbamExcelExport,
    getActiveCbamInstallation,
    getCbamCategories,
    getCbamCategoryDetail,
    getCbamCemsSourceDetail,
    getCbamCemsSources,
    getCbamCnCodeDetail,
    getCbamCnCodes,
    getCbamConstants,
    getCbamCountries,
    getCbamCurrencies,
    getCbamEmissionsEnergy,
    getCbamEmissionsEnergyPrefill,
    getCbamInstallationById,
    getCbamInstallationsList,
    getCbamIpccFuels,
    getCbamPrecursorsData,
    getCbamProcessesData,
    getCbamProductNames,
    getCbamProductionRoutes,
    getCbamProducts,
    getCbamSourceStreamDetail,
    getCbamSourceStreams,
    getCbamSourceStreamsSummary,
    getCbamSpecifications,
    getCbamSummaryCommunication,
    getCbamSummaryProcesses,
    getCbamTools,
    previewCbamCarbonPrice,
    previewCbamChpUnit,
    updateCbamCemsSource,
    updateCbamChpUnit,
    updateCbamEmissionsEnergy,
    updateCbamInstallation,
    updateCbamPrecursorData,
    updateCbamProcessData,
    updateCbamProduct,
    updateCbamSourceStream,
} from "./api";
import type {
    CBAMCalculatePreviewPayload,
    CBAMCalculatePreviewResponse,
    CBAMCarbonPricePreviewRequest,
    CBAMCarbonPricePreviewResponse,
    CBAMCategoryDetailResponse,
    CBAMCategorySummary,
    CBAMCEMSSourceInput,
    CBAMCEMSSourcePreviewResponse,
    CBAMCEMSSourceResponse,
    CBAMCEMSSourceUpdate,
    CBAMCHPUnitInput,
    CBAMCHPUnitResponse,
    CBAMCNCodeDetail,
    CBAMConstantsResponse,
    CBAMCountryOption,
    CBAMCurrencyOption,
    CBAMEmissionsEnergyPrefillResponse,
    CBAMEmissionsEnergyResponse,
    CBAMEmissionsEnergyUpdate,
    CBAMInstallationCreate,
    CBAMInstallationEmissionsSummary,
    CBAMInstallationResponse,
    CBAMInstallationUpdate,
    CBAMIPCCFuelOption,
    CBAMProcessEmissionBulkUpdate,
    CBAMProcessEmissionDataInput,
    CBAMProcessEmissionDataResponse,
    CBAMProductDeclarationInput,
    CBAMProductDeclarationResponse,
    CBAMPurchasedPrecursorBulkUpdate,
    CBAMPurchasedPrecursorDataInput,
    CBAMPurchasedPrecursorDataResponse,
    CBAMSourceStreamCreate,
    CBAMSourceStreamResponse,
    CBAMSourceStreamUpdate,
    CBAMSpecificationOption,
    CBAMSummaryCommunicationResponse,
    CBAMSummaryProcessesResponse,
} from "./types";

export const cbamKeys = {
    all: ["cbam"] as const,
    categories: (sector?: string) => ["cbam", "categories", sector || "all"] as const,
    categoryDetail: (categoryId?: string) => ["cbam", "category", categoryId] as const,
    routes: (categoryId?: string) => ["cbam", "routes", categoryId] as const,
    productNames: (categoryId?: string) => ["cbam", "productNames", categoryId] as const,
    specifications: (categoryId?: string, productName?: string) =>
        ["cbam", "specifications", categoryId, productName] as const,
    cnCodes: (params?: {
        category_id?: string;
        search?: string;
        only_customs_declarable?: boolean;
        limit?: number;
        offset?: number;
    }) =>
        [
            "cbam",
            "cnCodes",
            params?.category_id,
            params?.search,
            params?.only_customs_declarable,
            params?.limit,
            params?.offset,
        ] as const,
    cnCodeDetail: (cnCode?: string) => ["cbam", "cnCodeDetail", cnCode] as const,
    countries: (search?: string) => ["cbam", "countries", search || ""] as const,
    currencies: (search?: string) => ["cbam", "currencies", search || ""] as const,
    constants: () => ["cbam", "constants"] as const,
    ipccFuels: (search?: string) => ["cbam", "ipccFuels", search || ""] as const,
    installationsRoot: () => ["cbam", "installation"] as const,
    activeInstallation: () => ["cbam", "installation", "active"] as const,
    installationsList: () => ["cbam", "installation", "list"] as const,
    installationById: (id?: string) => ["cbam", "installation", id] as const,
    sourceStreams: (installationId?: string) => ["cbam", "sourceStreams", installationId] as const,
    sourceStreamsSummary: (installationId?: string) =>
        ["cbam", "sourceStreamsSummary", installationId] as const,
    sourceStreamDetail: (installationId?: string, streamId?: string) =>
        ["cbam", "sourceStream", installationId, streamId] as const,
    cemsSources: (installationId?: string) => ["cbam", "cemsSources", installationId] as const,
    cemsSourceDetail: (installationId?: string, cemsId?: string) =>
        ["cbam", "cemsSource", installationId, cemsId] as const,
    emissionsEnergy: (installationId?: string) => ["cbam", "emissionsEnergy", installationId] as const,
    emissionsEnergyPrefill: (installationId?: string) =>
        ["cbam", "emissionsEnergyPrefill", installationId] as const,
    processesData: (installationId?: string) => ["cbam", "processesData", installationId] as const,
    precursorsData: (installationId?: string) => ["cbam", "precursorsData", installationId] as const,
    tools: (installationId?: string) => ["cbam", "tools", installationId] as const,
    summaryProcesses: (installationId?: string) => ["cbam", "summaryProcesses", installationId] as const,
    products: (installationId?: string) => ["cbam", "products", installationId] as const,
    summaryCommunication: (installationId?: string) =>
        ["cbam", "summaryCommunication", installationId] as const,
};

// ==========================================
// CATALOG HOOKS
// ==========================================

export function useCbamCategories(sector?: string) {
    return useQuery<CBAMCategorySummary[], ApiRequestError>({
        queryKey: cbamKeys.categories(sector),
        queryFn: () => getCbamCategories(sector),
        staleTime: 1000 * 60 * 10,
    });
}

export function useCbamCategoryDetail(categoryId?: string) {
    return useQuery<CBAMCategoryDetailResponse | null, ApiRequestError>({
        queryKey: cbamKeys.categoryDetail(categoryId),
        queryFn: () => (categoryId ? getCbamCategoryDetail(categoryId) : null),
        enabled: Boolean(categoryId),
        staleTime: 1000 * 60 * 10,
    });
}

export function useCbamProductionRoutes(categoryId?: string) {
    return useQuery<string[], ApiRequestError>({
        queryKey: cbamKeys.routes(categoryId),
        queryFn: () => (categoryId ? getCbamProductionRoutes(categoryId) : []),
        enabled: Boolean(categoryId),
        staleTime: 1000 * 60 * 10,
    });
}

export function useCbamProductNames(categoryId?: string) {
    return useQuery<string[], ApiRequestError>({
        queryKey: cbamKeys.productNames(categoryId),
        queryFn: () => (categoryId ? getCbamProductNames(categoryId) : []),
        enabled: Boolean(categoryId),
        staleTime: 1000 * 60 * 10,
    });
}

export function useCbamSpecifications(categoryId?: string, productName?: string) {
    return useQuery<CBAMSpecificationOption[], ApiRequestError>({
        queryKey: cbamKeys.specifications(categoryId, productName),
        queryFn: () =>
            categoryId && productName ? getCbamSpecifications(categoryId, productName) : [],
        enabled: Boolean(categoryId && productName),
        staleTime: 1000 * 60 * 10,
    });
}

export function useCbamCnCodes(params?: {
    category_id?: string;
    search?: string;
    only_customs_declarable?: boolean;
    limit?: number;
    offset?: number;
}) {
    return useQuery<CBAMCNCodeDetail[], ApiRequestError>({
        queryKey: cbamKeys.cnCodes(params),
        queryFn: () => getCbamCnCodes(params),
        staleTime: 1000 * 60 * 10,
    });
}

export function useCbamCurrencies(search?: string) {
    return useQuery<CBAMCurrencyOption[], ApiRequestError>({
        queryKey: cbamKeys.currencies(search),
        queryFn: () => getCbamCurrencies(search),
        staleTime: 1000 * 60 * 30,
    });
}

export function useCbamConstants() {
    return useQuery<CBAMConstantsResponse, ApiRequestError>({
        queryKey: cbamKeys.constants(),
        queryFn: getCbamConstants,
        staleTime: 1000 * 60 * 60,
    });
}

export function useCbamCnCodeDetail(cnCode?: string) {
    return useQuery<CBAMCNCodeDetail | null, ApiRequestError>({
        queryKey: cbamKeys.cnCodeDetail(cnCode),
        queryFn: () => (cnCode ? getCbamCnCodeDetail(cnCode) : null),
        enabled: Boolean(cnCode),
        staleTime: 1000 * 60 * 10,
    });
}

export function useCbamCountries(search?: string) {
    return useQuery<CBAMCountryOption[], ApiRequestError>({
        queryKey: cbamKeys.countries(search),
        queryFn: () => getCbamCountries(search),
        staleTime: 1000 * 60 * 30,
    });
}

export function useCbamIpccFuels(search?: string) {
    return useQuery<CBAMIPCCFuelOption[], ApiRequestError>({
        queryKey: cbamKeys.ipccFuels(search),
        queryFn: () => getCbamIpccFuels(search),
        staleTime: 1000 * 60 * 30,
    });
}

// ==========================================
// INSTALLATION HOOKS
// ==========================================

export function useActiveCbamInstallation() {
    return useQuery<CBAMInstallationResponse | null, ApiRequestError>({
        queryKey: cbamKeys.activeInstallation(),
        queryFn: getActiveCbamInstallation,
    });
}

export function useCbamInstallations() {
    return useQuery<CBAMInstallationResponse[], ApiRequestError>({
        queryKey: cbamKeys.installationsList(),
        queryFn: getCbamInstallationsList,
    });
}

export function useCbamInstallationById(id?: string) {
    return useQuery<CBAMInstallationResponse | null, ApiRequestError>({
        queryKey: cbamKeys.installationById(id),
        queryFn: () => (id ? getCbamInstallationById(id) : null),
        enabled: Boolean(id),
    });
}

export function useCreateCbamInstallation() {
    const queryClient = useQueryClient();
    return useMutation<CBAMInstallationResponse, ApiRequestError, CBAMInstallationCreate>({
        mutationFn: createCbamInstallation,
        onSuccess: (created) => {
            queryClient.invalidateQueries({ queryKey: cbamKeys.installationsRoot() });
            queryClient.invalidateQueries({ queryKey: cbamKeys.sourceStreams(created.id) });
            queryClient.invalidateQueries({ queryKey: cbamKeys.sourceStreamsSummary(created.id) });
        },
    });
}

export function useUpdateCbamInstallation() {
    const queryClient = useQueryClient();
    return useMutation<
        CBAMInstallationResponse,
        ApiRequestError,
        { id: string; payload: CBAMInstallationUpdate }
    >({
        mutationFn: ({ id, payload }) => updateCbamInstallation(id, payload),
        onSuccess: (_data, variables) => {
            queryClient.invalidateQueries({ queryKey: cbamKeys.installationsRoot() });
            queryClient.invalidateQueries({ queryKey: cbamKeys.sourceStreams(variables.id) });
            queryClient.invalidateQueries({ queryKey: cbamKeys.sourceStreamsSummary(variables.id) });
        },
    });
}

export function useActivateCbamInstallation() {
    const queryClient = useQueryClient();
    return useMutation<CBAMInstallationResponse, ApiRequestError, string>({
        mutationFn: activateCbamInstallation,
        onSuccess: (activated) => {
            queryClient.invalidateQueries({ queryKey: cbamKeys.installationsRoot() });
            queryClient.invalidateQueries({ queryKey: cbamKeys.sourceStreams(activated.id) });
            queryClient.invalidateQueries({ queryKey: cbamKeys.sourceStreamsSummary(activated.id) });
        },
    });
}

export function useDeleteCbamInstallation() {
    const queryClient = useQueryClient();
    return useMutation<void, ApiRequestError, string>({
        mutationFn: deleteCbamInstallation,
        onSuccess: (_data, deletedId) => {
            queryClient.invalidateQueries({ queryKey: cbamKeys.installationsRoot() });
            queryClient.removeQueries({ queryKey: cbamKeys.sourceStreams(deletedId) });
            queryClient.removeQueries({ queryKey: cbamKeys.sourceStreamsSummary(deletedId) });
        },
    });
}

export function useExportCbamExcel() {
    return useMutation<{ filename: string }, ApiRequestError, { installationId: string; filename?: string }>({
        mutationFn: ({ installationId, filename }) =>
            downloadCbamExcelExport(installationId, filename),
    });
}

// ==========================================
// SOURCE STREAMS HOOKS
// ==========================================

export function useCbamSourceStreams(installationId?: string) {
    return useQuery<CBAMSourceStreamResponse[], ApiRequestError>({
        queryKey: cbamKeys.sourceStreams(installationId),
        queryFn: () => (installationId ? getCbamSourceStreams(installationId) : []),
        enabled: Boolean(installationId),
    });
}

export function useCbamSourceStreamsSummary(installationId?: string) {
    return useQuery<CBAMInstallationEmissionsSummary | null, ApiRequestError>({
        queryKey: cbamKeys.sourceStreamsSummary(installationId),
        queryFn: () => (installationId ? getCbamSourceStreamsSummary(installationId) : null),
        enabled: Boolean(installationId),
    });
}

export function useCbamSourceStreamDetail(installationId?: string, streamId?: string) {
    return useQuery<CBAMSourceStreamResponse | null, ApiRequestError>({
        queryKey: cbamKeys.sourceStreamDetail(installationId, streamId),
        queryFn: () =>
            installationId && streamId
                ? getCbamSourceStreamDetail(installationId, streamId)
                : null,
        enabled: Boolean(installationId && streamId),
    });
}

function invalidateSheetBDownstream(
    queryClient: ReturnType<typeof useQueryClient>,
    installationId: string,
) {
    queryClient.invalidateQueries({ queryKey: cbamKeys.emissionsEnergy(installationId) });
    queryClient.invalidateQueries({ queryKey: cbamKeys.summaryProcesses(installationId) });
    queryClient.invalidateQueries({ queryKey: cbamKeys.summaryCommunication(installationId) });
}

export function useCreateCbamSourceStream() {
    const queryClient = useQueryClient();
    return useMutation<
        CBAMSourceStreamResponse,
        ApiRequestError,
        { installationId: string; payload: CBAMSourceStreamCreate }
    >({
        mutationFn: ({ installationId, payload }) => createCbamSourceStream(installationId, payload),
        onSuccess: (_data, variables) => {
            queryClient.invalidateQueries({ queryKey: cbamKeys.sourceStreams(variables.installationId) });
            queryClient.invalidateQueries({
                queryKey: cbamKeys.sourceStreamsSummary(variables.installationId),
            });
            invalidateSheetBDownstream(queryClient, variables.installationId);
        },
    });
}

export function useBulkSaveCbamSourceStreams() {
    const queryClient = useQueryClient();
    return useMutation<
        CBAMSourceStreamResponse[],
        ApiRequestError,
        { installationId: string; streams: CBAMSourceStreamCreate[] }
    >({
        mutationFn: ({ installationId, streams }) =>
            bulkSaveCbamSourceStreams(installationId, streams),
        onSuccess: (_data, variables) => {
            queryClient.invalidateQueries({ queryKey: cbamKeys.sourceStreams(variables.installationId) });
            queryClient.invalidateQueries({
                queryKey: cbamKeys.sourceStreamsSummary(variables.installationId),
            });
            invalidateSheetBDownstream(queryClient, variables.installationId);
        },
    });
}

export function useUpdateCbamSourceStream() {
    const queryClient = useQueryClient();
    return useMutation<
        CBAMSourceStreamResponse,
        ApiRequestError,
        { installationId: string; streamId: string; payload: CBAMSourceStreamUpdate }
    >({
        mutationFn: ({ installationId, streamId, payload }) =>
            updateCbamSourceStream(installationId, streamId, payload),
        onSuccess: (_data, variables) => {
            queryClient.invalidateQueries({ queryKey: cbamKeys.sourceStreams(variables.installationId) });
            queryClient.invalidateQueries({
                queryKey: cbamKeys.sourceStreamsSummary(variables.installationId),
            });
            queryClient.invalidateQueries({
                queryKey: cbamKeys.sourceStreamDetail(variables.installationId, variables.streamId),
            });
            invalidateSheetBDownstream(queryClient, variables.installationId);
        },
    });
}

export function useDeleteCbamSourceStream() {
    const queryClient = useQueryClient();
    return useMutation<void, ApiRequestError, { installationId: string; streamId: string }>({
        mutationFn: ({ installationId, streamId }) => deleteCbamSourceStream(installationId, streamId),
        onSuccess: (_data, variables) => {
            queryClient.invalidateQueries({ queryKey: cbamKeys.sourceStreams(variables.installationId) });
            queryClient.invalidateQueries({
                queryKey: cbamKeys.sourceStreamsSummary(variables.installationId),
            });
            queryClient.removeQueries({
                queryKey: cbamKeys.sourceStreamDetail(variables.installationId, variables.streamId),
            });
            invalidateSheetBDownstream(queryClient, variables.installationId);
        },
    });
}

export function useCalculateCbamPreview() {
    return useMutation<
        CBAMCalculatePreviewResponse,
        ApiRequestError,
        { installationId: string; payload: CBAMCalculatePreviewPayload }
    >({
        mutationFn: ({ installationId, payload }) => calculateCbamPreview(installationId, payload),
    });
}

// ==========================================
// CEMS SOURCES HOOKS (Sheet B Section c)
// ==========================================

export function useCbamCemsSources(installationId?: string) {
    return useQuery<CBAMCEMSSourceResponse[], ApiRequestError>({
        queryKey: cbamKeys.cemsSources(installationId),
        queryFn: () => (installationId ? getCbamCemsSources(installationId) : []),
        enabled: Boolean(installationId),
    });
}

export function useCbamCemsSourceDetail(installationId?: string, cemsId?: string) {
    return useQuery<CBAMCEMSSourceResponse | null, ApiRequestError>({
        queryKey: cbamKeys.cemsSourceDetail(installationId, cemsId),
        queryFn: () =>
            installationId && cemsId ? getCbamCemsSourceDetail(installationId, cemsId) : null,
        enabled: Boolean(installationId && cemsId),
    });
}

export function useCreateCbamCemsSource() {
    const queryClient = useQueryClient();
    return useMutation<
        CBAMCEMSSourceResponse,
        ApiRequestError,
        { installationId: string; payload: CBAMCEMSSourceInput }
    >({
        mutationFn: ({ installationId, payload }) => createCbamCemsSource(installationId, payload),
        onSuccess: (_data, variables) => {
            queryClient.invalidateQueries({ queryKey: cbamKeys.cemsSources(variables.installationId) });
            invalidateSheetBDownstream(queryClient, variables.installationId);
        },
    });
}

export function useUpdateCbamCemsSource() {
    const queryClient = useQueryClient();
    return useMutation<
        CBAMCEMSSourceResponse,
        ApiRequestError,
        { installationId: string; cemsId: string; payload: CBAMCEMSSourceUpdate }
    >({
        mutationFn: ({ installationId, cemsId, payload }) =>
            updateCbamCemsSource(installationId, cemsId, payload),
        onSuccess: (_data, variables) => {
            queryClient.invalidateQueries({ queryKey: cbamKeys.cemsSources(variables.installationId) });
            queryClient.invalidateQueries({
                queryKey: cbamKeys.cemsSourceDetail(variables.installationId, variables.cemsId),
            });
            invalidateSheetBDownstream(queryClient, variables.installationId);
        },
    });
}

export function useDeleteCbamCemsSource() {
    const queryClient = useQueryClient();
    return useMutation<void, ApiRequestError, { installationId: string; cemsId: string }>({
        mutationFn: ({ installationId, cemsId }) => deleteCbamCemsSource(installationId, cemsId),
        onSuccess: (_data, variables) => {
            queryClient.invalidateQueries({ queryKey: cbamKeys.cemsSources(variables.installationId) });
            queryClient.removeQueries({
                queryKey: cbamKeys.cemsSourceDetail(variables.installationId, variables.cemsId),
            });
            invalidateSheetBDownstream(queryClient, variables.installationId);
        },
    });
}

export function useCalculateCbamCemsPreview() {
    return useMutation<
        CBAMCEMSSourcePreviewResponse,
        ApiRequestError,
        { installationId: string; payload: CBAMCEMSSourceInput }
    >({
        mutationFn: ({ installationId, payload }) =>
            calculateCbamCemsPreview(installationId, payload),
    });
}

// ==========================================
// SHEET C: EMISSIONS & ENERGY HOOKS
// ==========================================

export function useCbamEmissionsEnergy(installationId?: string) {
    return useQuery<CBAMEmissionsEnergyResponse | null, ApiRequestError>({
        queryKey: cbamKeys.emissionsEnergy(installationId),
        queryFn: () => (installationId ? getCbamEmissionsEnergy(installationId) : null),
        enabled: Boolean(installationId),
    });
}

export function useUpdateCbamEmissionsEnergy() {
    const queryClient = useQueryClient();
    return useMutation<
        CBAMEmissionsEnergyResponse,
        ApiRequestError,
        { installationId: string; payload: CBAMEmissionsEnergyUpdate }
    >({
        mutationFn: ({ installationId, payload }) =>
            updateCbamEmissionsEnergy(installationId, payload),
        onSuccess: (_data, variables) => {
            queryClient.invalidateQueries({
                queryKey: cbamKeys.emissionsEnergy(variables.installationId),
            });
            queryClient.invalidateQueries({
                queryKey: cbamKeys.summaryProcesses(variables.installationId),
            });
            queryClient.invalidateQueries({
                queryKey: cbamKeys.summaryCommunication(variables.installationId),
            });
        },
    });
}

export function useCbamEmissionsEnergyPrefill(installationId?: string, enabled = false) {
    return useQuery<CBAMEmissionsEnergyPrefillResponse | null, ApiRequestError>({
        queryKey: cbamKeys.emissionsEnergyPrefill(installationId),
        queryFn: () => (installationId ? getCbamEmissionsEnergyPrefill(installationId) : null),
        enabled: Boolean(installationId) && enabled,
    });
}

// ==========================================
// SHEET D & SHEET E: PROCESSES & PRECURSORS DATA HOOKS
// ==========================================

export function useCbamProcessesData(installationId?: string) {
    return useQuery<CBAMProcessEmissionDataResponse[], ApiRequestError>({
        queryKey: cbamKeys.processesData(installationId),
        queryFn: () => (installationId ? getCbamProcessesData(installationId) : []),
        enabled: Boolean(installationId),
    });
}

export function useUpdateCbamProcessData() {
    const queryClient = useQueryClient();
    return useMutation<
        CBAMProcessEmissionDataResponse,
        ApiRequestError,
        { installationId: string; processId: string; payload: CBAMProcessEmissionDataInput }
    >({
        mutationFn: ({ installationId, processId, payload }) =>
            updateCbamProcessData(installationId, processId, payload),
        onSuccess: (_data, variables) => {
            queryClient.invalidateQueries({
                queryKey: cbamKeys.processesData(variables.installationId),
            });
            queryClient.invalidateQueries({
                queryKey: cbamKeys.summaryProcesses(variables.installationId),
            });
            queryClient.invalidateQueries({
                queryKey: cbamKeys.products(variables.installationId),
            });
            queryClient.invalidateQueries({
                queryKey: cbamKeys.summaryCommunication(variables.installationId),
            });
        },
    });
}

export function useBulkUpdateCbamProcessesData() {
    const queryClient = useQueryClient();
    return useMutation<
        CBAMProcessEmissionDataResponse[],
        ApiRequestError,
        { installationId: string; payload: CBAMProcessEmissionBulkUpdate }
    >({
        mutationFn: ({ installationId, payload }) =>
            bulkUpdateCbamProcessesData(installationId, payload),
        onSuccess: (_data, variables) => {
            queryClient.invalidateQueries({
                queryKey: cbamKeys.processesData(variables.installationId),
            });
            queryClient.invalidateQueries({
                queryKey: cbamKeys.summaryProcesses(variables.installationId),
            });
            queryClient.invalidateQueries({
                queryKey: cbamKeys.products(variables.installationId),
            });
            queryClient.invalidateQueries({
                queryKey: cbamKeys.summaryCommunication(variables.installationId),
            });
        },
    });
}

export function useCbamPrecursorsData(installationId?: string) {
    return useQuery<CBAMPurchasedPrecursorDataResponse[], ApiRequestError>({
        queryKey: cbamKeys.precursorsData(installationId),
        queryFn: () => (installationId ? getCbamPrecursorsData(installationId) : []),
        enabled: Boolean(installationId),
    });
}

export function useUpdateCbamPrecursorData() {
    const queryClient = useQueryClient();
    return useMutation<
        CBAMPurchasedPrecursorDataResponse,
        ApiRequestError,
        { installationId: string; precursorId: string; payload: CBAMPurchasedPrecursorDataInput }
    >({
        mutationFn: ({ installationId, precursorId, payload }) =>
            updateCbamPrecursorData(installationId, precursorId, payload),
        onSuccess: (_data, variables) => {
            queryClient.invalidateQueries({
                queryKey: cbamKeys.precursorsData(variables.installationId),
            });
            queryClient.invalidateQueries({
                queryKey: cbamKeys.summaryProcesses(variables.installationId),
            });
            queryClient.invalidateQueries({
                queryKey: cbamKeys.products(variables.installationId),
            });
            queryClient.invalidateQueries({
                queryKey: cbamKeys.summaryCommunication(variables.installationId),
            });
        },
    });
}

export function useBulkUpdateCbamPrecursorsData() {
    const queryClient = useQueryClient();
    return useMutation<
        CBAMPurchasedPrecursorDataResponse[],
        ApiRequestError,
        { installationId: string; payload: CBAMPurchasedPrecursorBulkUpdate }
    >({
        mutationFn: ({ installationId, payload }) =>
            bulkUpdateCbamPrecursorsData(installationId, payload),
        onSuccess: (_data, variables) => {
            queryClient.invalidateQueries({
                queryKey: cbamKeys.precursorsData(variables.installationId),
            });
            queryClient.invalidateQueries({
                queryKey: cbamKeys.summaryProcesses(variables.installationId),
            });
            queryClient.invalidateQueries({
                queryKey: cbamKeys.products(variables.installationId),
            });
            queryClient.invalidateQueries({
                queryKey: cbamKeys.summaryCommunication(variables.installationId),
            });
        },
    });
}

// ==========================================
// SHEET F: CHP TOOLS & CARBON PRICE PREVIEW HOOKS
// ==========================================

export function useCbamTools(installationId?: string) {
    return useQuery<CBAMCHPUnitResponse[], ApiRequestError>({
        queryKey: cbamKeys.tools(installationId),
        queryFn: () => (installationId ? getCbamTools(installationId) : []),
        enabled: Boolean(installationId),
    });
}

export function useUpdateCbamChpUnit() {
    const queryClient = useQueryClient();
    return useMutation<
        CBAMCHPUnitResponse,
        ApiRequestError,
        { installationId: string; unitIndex: 1 | 2; payload: CBAMCHPUnitInput }
    >({
        mutationFn: ({ installationId, unitIndex, payload }) =>
            updateCbamChpUnit(installationId, unitIndex, payload),
        onSuccess: (_data, variables) => {
            queryClient.invalidateQueries({ queryKey: cbamKeys.tools(variables.installationId) });
        },
    });
}

export function usePreviewCbamChpUnit() {
    return useMutation<
        CBAMCHPUnitResponse,
        ApiRequestError,
        { installationId: string; payload: CBAMCHPUnitInput }
    >({
        mutationFn: ({ installationId, payload }) => previewCbamChpUnit(installationId, payload),
    });
}

export function usePreviewCbamCarbonPrice() {
    return useMutation<
        CBAMCarbonPricePreviewResponse,
        ApiRequestError,
        { installationId: string; payload: CBAMCarbonPricePreviewRequest }
    >({
        mutationFn: ({ installationId, payload }) =>
            previewCbamCarbonPrice(installationId, payload),
    });
}

// ==========================================
// SUMMARY_PROCESSES, SUMMARY_PRODUCTS & COMMUNICATION HOOKS
// ==========================================

export function useCbamSummaryProcesses(installationId?: string) {
    return useQuery<CBAMSummaryProcessesResponse | null, ApiRequestError>({
        queryKey: cbamKeys.summaryProcesses(installationId),
        queryFn: () => (installationId ? getCbamSummaryProcesses(installationId) : null),
        enabled: Boolean(installationId),
        retry: false,
    });
}

export function useCbamProducts(installationId?: string) {
    return useQuery<CBAMProductDeclarationResponse[], ApiRequestError>({
        queryKey: cbamKeys.products(installationId),
        queryFn: () => (installationId ? getCbamProducts(installationId) : []),
        enabled: Boolean(installationId),
    });
}

export function useCreateCbamProduct() {
    const queryClient = useQueryClient();
    return useMutation<
        CBAMProductDeclarationResponse,
        ApiRequestError,
        { installationId: string; payload: CBAMProductDeclarationInput }
    >({
        mutationFn: ({ installationId, payload }) => createCbamProduct(installationId, payload),
        onSuccess: (_data, variables) => {
            queryClient.invalidateQueries({ queryKey: cbamKeys.products(variables.installationId) });
            queryClient.invalidateQueries({
                queryKey: cbamKeys.summaryCommunication(variables.installationId),
            });
        },
    });
}

export function useBulkSaveCbamProducts() {
    const queryClient = useQueryClient();
    return useMutation<
        CBAMProductDeclarationResponse[],
        ApiRequestError,
        { installationId: string; products: CBAMProductDeclarationInput[] }
    >({
        mutationFn: ({ installationId, products }) =>
            bulkSaveCbamProducts(installationId, products),
        onSuccess: (_data, variables) => {
            queryClient.invalidateQueries({ queryKey: cbamKeys.products(variables.installationId) });
            queryClient.invalidateQueries({
                queryKey: cbamKeys.summaryCommunication(variables.installationId),
            });
        },
    });
}

export function useUpdateCbamProduct() {
    const queryClient = useQueryClient();
    return useMutation<
        CBAMProductDeclarationResponse,
        ApiRequestError,
        { installationId: string; productId: string; payload: CBAMProductDeclarationInput }
    >({
        mutationFn: ({ installationId, productId, payload }) =>
            updateCbamProduct(installationId, productId, payload),
        onSuccess: (_data, variables) => {
            queryClient.invalidateQueries({ queryKey: cbamKeys.products(variables.installationId) });
            queryClient.invalidateQueries({
                queryKey: cbamKeys.summaryCommunication(variables.installationId),
            });
        },
    });
}

export function useDeleteCbamProduct() {
    const queryClient = useQueryClient();
    return useMutation<void, ApiRequestError, { installationId: string; productId: string }>({
        mutationFn: ({ installationId, productId }) => deleteCbamProduct(installationId, productId),
        onSuccess: (_data, variables) => {
            queryClient.invalidateQueries({ queryKey: cbamKeys.products(variables.installationId) });
            queryClient.invalidateQueries({
                queryKey: cbamKeys.summaryCommunication(variables.installationId),
            });
        },
    });
}

export function useCbamSummaryCommunication(installationId?: string) {
    return useQuery<CBAMSummaryCommunicationResponse | null, ApiRequestError>({
        queryKey: cbamKeys.summaryCommunication(installationId),
        queryFn: () => (installationId ? getCbamSummaryCommunication(installationId) : null),
        enabled: Boolean(installationId),
        retry: false,
    });
}

// ==========================================
// COMPOSITE WORKSPACE & RBAC HOOK
// ==========================================

export function useCbamWorkspace() {
    const { canRead, canWrite, canAdmin, isLoading: isLoadingPermissions } = usePermission("cbam", "write");
    const activeQuery = useActiveCbamInstallation();
    const listQuery = useCbamInstallations();
    const viewedInstallationId = useCbamStore((s) => s.viewedInstallationId);
    const setViewedInstallationId = useCbamStore((s) => s.setViewedInstallationId);

    const installations = listQuery.data ?? [];
    const activeInstallation =
        installations.find((item) => item.is_active) ?? activeQuery.data ?? null;

    const viewedInstallation = viewedInstallationId
        ? installations.find((item) => item.id === viewedInstallationId) ?? null
        : null;

    const selectedInstallation = viewedInstallation ?? activeInstallation;

    return {
        canRead,
        canWrite,
        canAdmin,
        installations,
        activeInstallation,
        selectedInstallation,
        isViewingInactive: Boolean(selectedInstallation && !selectedInstallation.is_active),
        isLoading: activeQuery.isLoading || listQuery.isLoading || isLoadingPermissions,
        isError: activeQuery.isError || listQuery.isError,
        error: listQuery.error ?? activeQuery.error ?? null,
        setViewedInstallationId,
    };
}

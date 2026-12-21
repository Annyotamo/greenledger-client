import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
    getActivityDocuments,
    getFuelActivities,
    getFuelActivitiesPaginated,
    getFuelActivityById,
    approveFuelActivity,
    verifyFuelActivity,
    rejectFuelActivity,
    submitFuelActivity,
    deleteFuelActivity,
    amendFuelActivity,
    bulkCreateFuelActivities,
    bulkUploadFuelExcel,
    getElectricityActivities,
    getElectricityActivityById,
    approveElectricityActivity,
    verifyElectricityActivity,
    rejectElectricityActivity,
    submitElectricityActivity,
    deleteElectricityActivity,
    amendElectricityActivity,
} from "./api";
import type {
    ActivityDocumentListFilterParams,
    ActivityDocumentListResponse,
    FuelActivityBulkExcelResponse,
    FuelActivityFilterParams,
    FuelBulkCreateResult,
    PaginatedFuelActivitiesResult,
} from "./types";

export function useFuelActivities(filters?: FuelActivityFilterParams) {
    return useQuery({
        queryKey: ["fuel-activities", filters],
        queryFn: () => getFuelActivities(filters),
    });
}

export function useFuelActivitiesPaginated(filters?: FuelActivityFilterParams) {
    return useQuery<PaginatedFuelActivitiesResult, Error>({
        queryKey: ["fuel-activities", "paginated", filters],
        queryFn: () => getFuelActivitiesPaginated(filters),
        placeholderData: (prev) => prev,
    });
}

export function useFuelActivity(activityId: string | null) {
    return useQuery({
        queryKey: ["fuel-activity", activityId],
        queryFn: () => getFuelActivityById(activityId!),
        enabled: Boolean(activityId),
    });
}

export function useApproveFuelActivity() {
    const queryClient = useQueryClient();
    return useMutation<unknown, Error, string>({
        mutationFn: (activityId: string) => approveFuelActivity(activityId),
        onSuccess: (_data, activityId) => {
            queryClient.invalidateQueries({ queryKey: ["fuel-activities"] });
            queryClient.invalidateQueries({ queryKey: ["fuel-activity", activityId] });
            queryClient.invalidateQueries({ queryKey: ["ghg-dashboard"] });
            queryClient.invalidateQueries({ queryKey: ["energy-dashboard"] });
        },
    });
}

/** Backward-compatible alias for useApproveFuelActivity */
export function useVerifyFuelActivity() {
    return useApproveFuelActivity();
}

export function useRejectFuelActivity() {
    const queryClient = useQueryClient();
    return useMutation<unknown, Error, { activityId: string; rejectedReason: string }>({
        mutationFn: ({ activityId, rejectedReason }) => rejectFuelActivity(activityId, rejectedReason),
        onSuccess: (_data, { activityId }) => {
            queryClient.invalidateQueries({ queryKey: ["fuel-activities"] });
            queryClient.invalidateQueries({ queryKey: ["fuel-activity", activityId] });
            queryClient.invalidateQueries({ queryKey: ["ghg-dashboard"] });
            queryClient.invalidateQueries({ queryKey: ["energy-dashboard"] });
        },
    });
}

export function useSubmitFuelActivity() {
    const queryClient = useQueryClient();
    return useMutation<unknown, Error, string>({
        mutationFn: (activityId: string) => submitFuelActivity(activityId),
        onSuccess: (_data, activityId) => {
            queryClient.invalidateQueries({ queryKey: ["fuel-activities"] });
            queryClient.invalidateQueries({ queryKey: ["fuel-activity", activityId] });
        },
    });
}

export function useDeleteFuelActivity() {
    const queryClient = useQueryClient();
    return useMutation<unknown, Error, string>({
        mutationFn: (activityId: string) => deleteFuelActivity(activityId),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["fuel-activities"] });
            queryClient.invalidateQueries({ queryKey: ["ghg-dashboard"] });
            queryClient.invalidateQueries({ queryKey: ["energy-dashboard"] });
        },
    });
}

export function useAmendFuelActivity() {
    const queryClient = useQueryClient();
    return useMutation<unknown, Error, { activityId: string; payload: Record<string, unknown> }>({
        mutationFn: ({ activityId, payload }) => amendFuelActivity(activityId, payload),
        onSuccess: (_data, { activityId }) => {
            queryClient.invalidateQueries({ queryKey: ["fuel-activities"] });
            queryClient.invalidateQueries({ queryKey: ["fuel-activity", activityId] });
            queryClient.invalidateQueries({ queryKey: ["ghg-dashboard"] });
            queryClient.invalidateQueries({ queryKey: ["energy-dashboard"] });
        },
    });
}

export function useBulkCreateFuelActivities() {
    const queryClient = useQueryClient();
    return useMutation<FuelBulkCreateResult, Error, Array<Record<string, unknown>>>({
        mutationFn: (items) => bulkCreateFuelActivities(items),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["fuel-activities"] });
            queryClient.invalidateQueries({ queryKey: ["ghg-dashboard"] });
            queryClient.invalidateQueries({ queryKey: ["energy-dashboard"] });
        },
    });
}

export function useBulkUploadFuelExcel() {
    const queryClient = useQueryClient();
    return useMutation<
        FuelActivityBulkExcelResponse,
        Error,
        { reportingPeriodId: string; file: File; sourceId?: string }
    >({
        mutationFn: (params) => bulkUploadFuelExcel(params),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["fuel-activities"] });
            queryClient.invalidateQueries({ queryKey: ["ghg-dashboard"] });
            queryClient.invalidateQueries({ queryKey: ["energy-dashboard"] });
        },
    });
}

export function useActivityDocuments(filters?: ActivityDocumentListFilterParams) {
    return useQuery<ActivityDocumentListResponse, Error>({
        queryKey: ["activity-documents", filters],
        queryFn: () => getActivityDocuments(filters),
    });
}

export function useElectricityActivities(filters?: {
    status?: string;
    accounting_method?: string;
    electricity_activity_type?: string;
    has_market_instrument?: boolean;
    market_instrument_type?: string;
    data_quality_tier?: string;
    source_type?: string;
    facility_id?: string;
    reporting_period_id?: string;
    activity_start_date?: string;
    activity_end_date?: string;
    page?: number;
    page_size?: number;
    sort_by?: string;
    sort_order?: string;
}) {
    return useQuery({
        queryKey: ["electricity-activities", filters],
        queryFn: () => getElectricityActivities(filters),
    });
}

export function useElectricityActivity(activityId: string | null) {
    return useQuery({
        queryKey: ["electricity-activity", activityId],
        queryFn: () => getElectricityActivityById(activityId!),
        enabled: Boolean(activityId),
    });
}

export function useApproveElectricityActivity() {
    const queryClient = useQueryClient();
    return useMutation<unknown, Error, string>({
        mutationFn: (activityId: string) => approveElectricityActivity(activityId),
        onSuccess: (_data, activityId) => {
            queryClient.invalidateQueries({ queryKey: ["electricity-activities"] });
            queryClient.invalidateQueries({ queryKey: ["electricity-activity", activityId] });
            queryClient.invalidateQueries({ queryKey: ["ghg-dashboard"] });
            queryClient.invalidateQueries({ queryKey: ["energy-dashboard"] });
        },
    });
}

/** Backward-compatible alias for useApproveElectricityActivity */
export function useVerifyElectricityActivity() {
    return useApproveElectricityActivity();
}

export function useRejectElectricityActivity() {
    const queryClient = useQueryClient();
    return useMutation<unknown, Error, { activityId: string; rejectedReason: string }>({
        mutationFn: ({ activityId, rejectedReason }) => rejectElectricityActivity(activityId, rejectedReason),
        onSuccess: (_data, { activityId }) => {
            queryClient.invalidateQueries({ queryKey: ["electricity-activities"] });
            queryClient.invalidateQueries({ queryKey: ["electricity-activity", activityId] });
            queryClient.invalidateQueries({ queryKey: ["ghg-dashboard"] });
            queryClient.invalidateQueries({ queryKey: ["energy-dashboard"] });
        },
    });
}

export function useSubmitElectricityActivity() {
    const queryClient = useQueryClient();
    return useMutation<unknown, Error, string>({
        mutationFn: (activityId: string) => submitElectricityActivity(activityId),
        onSuccess: (_data, activityId) => {
            queryClient.invalidateQueries({ queryKey: ["electricity-activities"] });
            queryClient.invalidateQueries({ queryKey: ["electricity-activity", activityId] });
        },
    });
}

export function useDeleteElectricityActivity() {
    const queryClient = useQueryClient();
    return useMutation<unknown, Error, string>({
        mutationFn: (activityId: string) => deleteElectricityActivity(activityId),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["electricity-activities"] });
            queryClient.invalidateQueries({ queryKey: ["ghg-dashboard"] });
            queryClient.invalidateQueries({ queryKey: ["energy-dashboard"] });
        },
    });
}

export function useAmendElectricityActivity() {
    const queryClient = useQueryClient();
    return useMutation<unknown, Error, { activityId: string; payload: Record<string, unknown> }>({
        mutationFn: ({ activityId, payload }) => amendElectricityActivity(activityId, payload),
        onSuccess: (_data, { activityId }) => {
            queryClient.invalidateQueries({ queryKey: ["electricity-activities"] });
            queryClient.invalidateQueries({ queryKey: ["electricity-activity", activityId] });
            queryClient.invalidateQueries({ queryKey: ["ghg-dashboard"] });
            queryClient.invalidateQueries({ queryKey: ["energy-dashboard"] });
        },
    });
}




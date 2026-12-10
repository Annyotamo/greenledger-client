"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
    createFacility,
    createFacilityContact,
    createFacilityMeter,
    createSubUnit,
    deleteFacility,
    deleteFacilityContact,
    deleteFacilityMeter,
    deleteSubUnit,
    getFacilities,
    getFacilitiesMap,
    getFacilitiesPaginated,
    getFacilityById,
    getFacilityContacts,
    getFacilityMeters,
    getSubUnitById,
    getSubUnits,
    updateFacility,
    updateFacilityContact,
    updateFacilityMeter,
    updateSubUnit,
} from "./api";
import type {
    CreateContactPayload,
    CreateFacilityPayload,
    CreateMeterPayload,
    CreateSubUnitPayload,
    Facility,
    FacilityContact,
    FacilityDetail,
    FacilityListQueryParams,
    FacilityMapItem,
    FacilityMapQueryParams,
    FacilityMeter,
    FacilitySubUnit,
    PaginatedFacilitiesResult,
    UpdateContactPayload,
    UpdateFacilityPayload,
    UpdateMeterPayload,
    UpdateSubUnitPayload,
} from "./types";

function invalidateFacilityCollection(queryClient: ReturnType<typeof useQueryClient>, facilityId?: string) {
    queryClient.invalidateQueries({ queryKey: ["facilities"] });
    queryClient.invalidateQueries({ queryKey: ["facilities-paginated"] });
    queryClient.invalidateQueries({ queryKey: ["facilities-map"] });
    if (facilityId) {
        queryClient.invalidateQueries({ queryKey: ["facility", facilityId] });
    }
}

export function useFacilities(params?: Omit<FacilityListQueryParams, "page">) {
    return useQuery<Facility[], Error>({
        queryKey: params ? ["facilities", params] : ["facilities"],
        queryFn: () => getFacilities(params),
    });
}

export function useFacilitiesPaginated(params: FacilityListQueryParams & { page: number }) {
    return useQuery<PaginatedFacilitiesResult, Error>({
        queryKey: ["facilities-paginated", params],
        queryFn: () => getFacilitiesPaginated(params),
        placeholderData: (prev) => prev,
    });
}

export function useFacilitiesMap(params?: FacilityMapQueryParams) {
    return useQuery<FacilityMapItem[], Error>({
        queryKey: ["facilities-map", params],
        queryFn: () => getFacilitiesMap(params),
    });
}

export function useFacility(facilityId: string) {
    return useQuery<FacilityDetail, Error>({
        queryKey: ["facility", facilityId],
        queryFn: () => getFacilityById(facilityId),
        enabled: Boolean(facilityId),
    });
}

export function useCreateFacility() {
    const queryClient = useQueryClient();

    return useMutation<Facility, Error, CreateFacilityPayload>({
        mutationFn: createFacility,
        onSuccess: () => invalidateFacilityCollection(queryClient),
    });
}

export function useUpdateFacility(facilityId: string) {
    const queryClient = useQueryClient();

    return useMutation<Facility, Error, UpdateFacilityPayload>({
        mutationFn: (payload) => updateFacility(facilityId, payload),
        onSuccess: () => invalidateFacilityCollection(queryClient, facilityId),
    });
}

export function useDeleteFacility() {
    const queryClient = useQueryClient();

    return useMutation<Facility, Error, string>({
        mutationFn: deleteFacility,
        onSuccess: (_, facilityId) => invalidateFacilityCollection(queryClient, facilityId),
    });
}

// ==========================================
// CONTACTS HOOKS
// ==========================================

export function useFacilityContacts(facilityId: string, activeOnly = true) {
    return useQuery<FacilityContact[], Error>({
        queryKey: ["facility-contacts", facilityId, activeOnly],
        queryFn: () => getFacilityContacts(facilityId, activeOnly),
        enabled: Boolean(facilityId),
    });
}

export function useCreateFacilityContact(facilityId: string) {
    const queryClient = useQueryClient();
    return useMutation<FacilityContact, Error, CreateContactPayload>({
        mutationFn: (payload) => createFacilityContact(facilityId, payload),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["facility-contacts", facilityId] });
            queryClient.invalidateQueries({ queryKey: ["facility", facilityId] });
        },
    });
}

export function useUpdateFacilityContact(facilityId: string) {
    const queryClient = useQueryClient();
    return useMutation<FacilityContact, Error, { contactId: string; payload: UpdateContactPayload }>({
        mutationFn: ({ contactId, payload }) => updateFacilityContact(facilityId, contactId, payload),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["facility-contacts", facilityId] });
            queryClient.invalidateQueries({ queryKey: ["facility", facilityId] });
        },
    });
}

export function useDeleteFacilityContact(facilityId: string) {
    const queryClient = useQueryClient();
    return useMutation<FacilityContact, Error, string>({
        mutationFn: (contactId) => deleteFacilityContact(facilityId, contactId),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["facility-contacts", facilityId] });
            queryClient.invalidateQueries({ queryKey: ["facility", facilityId] });
        },
    });
}

// ==========================================
// METERS HOOKS
// ==========================================

export function useFacilityMeters(
    facilityId: string,
    filters?: {
        active_only?: boolean;
        meter_type?: string;
        meter_status?: string;
        top_level_only?: boolean;
    },
) {
    return useQuery<FacilityMeter[], Error>({
        queryKey: ["facility-meters", facilityId, filters],
        queryFn: () => getFacilityMeters(facilityId, filters),
        enabled: Boolean(facilityId),
    });
}

export function useCreateFacilityMeter(facilityId: string) {
    const queryClient = useQueryClient();
    return useMutation<FacilityMeter, Error, CreateMeterPayload>({
        mutationFn: (payload) => createFacilityMeter(facilityId, payload),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["facility-meters", facilityId] });
            queryClient.invalidateQueries({ queryKey: ["facility", facilityId] });
        },
    });
}

export function useUpdateFacilityMeter(facilityId: string) {
    const queryClient = useQueryClient();
    return useMutation<FacilityMeter, Error, { meterId: string; payload: UpdateMeterPayload }>({
        mutationFn: ({ meterId, payload }) => updateFacilityMeter(facilityId, meterId, payload),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["facility-meters", facilityId] });
            queryClient.invalidateQueries({ queryKey: ["facility", facilityId] });
        },
    });
}

export function useDeleteFacilityMeter(facilityId: string) {
    const queryClient = useQueryClient();
    return useMutation<FacilityMeter, Error, string>({
        mutationFn: (meterId) => deleteFacilityMeter(facilityId, meterId),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["facility-meters", facilityId] });
            queryClient.invalidateQueries({ queryKey: ["facility", facilityId] });
        },
    });
}

// ==========================================
// SUB-UNITS HOOKS
// ==========================================

export function useSubUnits(
    facilityId: string,
    filters?: {
        active_only?: boolean;
        sub_unit_type?: string;
        status?: string;
    },
) {
    return useQuery<FacilitySubUnit[], Error>({
        queryKey: ["facility-sub-units", facilityId, filters],
        queryFn: () => getSubUnits(facilityId, filters),
        enabled: Boolean(facilityId),
    });
}

export function useSubUnit(facilityId: string, subUnitId: string) {
    return useQuery<FacilitySubUnit, Error>({
        queryKey: ["facility-sub-unit", facilityId, subUnitId],
        queryFn: () => getSubUnitById(facilityId, subUnitId),
        enabled: Boolean(facilityId && subUnitId),
    });
}

export function useCreateSubUnit(facilityId: string) {
    const queryClient = useQueryClient();

    return useMutation<FacilitySubUnit, Error, CreateSubUnitPayload>({
        mutationFn: (payload) => createSubUnit(facilityId, payload),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["facility-sub-units", facilityId] });
            invalidateFacilityCollection(queryClient, facilityId);
        },
    });
}

export function useUpdateSubUnit(facilityId: string) {
    const queryClient = useQueryClient();

    return useMutation<FacilitySubUnit, Error, { subUnitId: string; payload: UpdateSubUnitPayload }>({
        mutationFn: ({ subUnitId, payload }) => updateSubUnit(facilityId, subUnitId, payload),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["facility-sub-units", facilityId] });
            invalidateFacilityCollection(queryClient, facilityId);
        },
    });
}

export function useDeleteSubUnit(facilityId: string) {
    const queryClient = useQueryClient();

    return useMutation<{ id: string; is_active: boolean; status: string }, Error, string>({
        mutationFn: (subUnitId) => deleteSubUnit(facilityId, subUnitId),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["facility-sub-units", facilityId] });
            invalidateFacilityCollection(queryClient, facilityId);
        },
    });
}

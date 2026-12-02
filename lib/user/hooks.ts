"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
    confirmTotp,
    disableTotp,
    getMfaStatus,
    regenerateTotpRecoveryCodes,
    setupTotp,
    toggleMfa,
    updateCurrentUserProfile,
} from "./api";
import type {
    MfaStatusResponse,
    RecoveryCodesResponse,
    TotpConfirmRequest,
    TotpConfirmResponse,
    TotpDisableRequest,
    TotpDisableResponse,
    TotpRegenerateRecoveryCodesRequest,
    TotpSetupRequest,
    TotpSetupResponse,
    UserMfaStatusResponse,
    UserMfaToggleRequest,
    UserProfileUpdateRequest,
} from "./types";
import { USER_PROFILE_QUERY_KEY } from "@/lib/rbac/hooks";
import type { UserProfile } from "@/lib/rbac/types";

export const MFA_STATUS_QUERY_KEY = ["user", "mfa", "status"] as const;

export function useUpdateProfile() {
    const queryClient = useQueryClient();

    return useMutation<UserProfile, Error, UserProfileUpdateRequest>({
        mutationFn: updateCurrentUserProfile,
        onSuccess: (updatedUser) => {
            queryClient.setQueryData(USER_PROFILE_QUERY_KEY, updatedUser);
            queryClient.invalidateQueries({ queryKey: USER_PROFILE_QUERY_KEY });
        },
    });
}

export function useMfaStatus(enabled = true) {
    return useQuery<MfaStatusResponse, Error>({
        queryKey: MFA_STATUS_QUERY_KEY,
        queryFn: getMfaStatus,
        enabled,
        staleTime: 30 * 1000,
    });
}

export function useToggleMfa() {
    const queryClient = useQueryClient();

    return useMutation<UserMfaStatusResponse, Error, UserMfaToggleRequest>({
        mutationFn: toggleMfa,
        onSuccess: (res) => {
            queryClient.setQueryData<UserProfile | undefined>(USER_PROFILE_QUERY_KEY, (old) => {
                if (!old) return old;
                return { ...old, mfa_enabled: res.mfa_enabled };
            });
            queryClient.invalidateQueries({ queryKey: USER_PROFILE_QUERY_KEY });
            queryClient.invalidateQueries({ queryKey: MFA_STATUS_QUERY_KEY });
        },
    });
}

export function useSetupTotp() {
    return useMutation<TotpSetupResponse, Error, TotpSetupRequest>({
        mutationFn: setupTotp,
    });
}

export function useConfirmTotp() {
    const queryClient = useQueryClient();

    return useMutation<TotpConfirmResponse, Error, TotpConfirmRequest>({
        mutationFn: confirmTotp,
        onSuccess: (res) => {
            queryClient.setQueryData<UserProfile | undefined>(USER_PROFILE_QUERY_KEY, (old) => {
                if (!old) return old;
                return { ...old, totp_enabled: res.totp_enabled };
            });
            queryClient.invalidateQueries({ queryKey: USER_PROFILE_QUERY_KEY });
            queryClient.invalidateQueries({ queryKey: MFA_STATUS_QUERY_KEY });
        },
    });
}

export function useDisableTotp() {
    const queryClient = useQueryClient();

    return useMutation<TotpDisableResponse, Error, TotpDisableRequest>({
        mutationFn: disableTotp,
        onSuccess: (res) => {
            queryClient.setQueryData<UserProfile | undefined>(USER_PROFILE_QUERY_KEY, (old) => {
                if (!old) return old;
                return { ...old, totp_enabled: res.totp_enabled };
            });
            queryClient.invalidateQueries({ queryKey: USER_PROFILE_QUERY_KEY });
            queryClient.invalidateQueries({ queryKey: MFA_STATUS_QUERY_KEY });
        },
    });
}

export function useRegenerateRecoveryCodes() {
    const queryClient = useQueryClient();

    return useMutation<RecoveryCodesResponse, Error, TotpRegenerateRecoveryCodesRequest>({
        mutationFn: regenerateTotpRecoveryCodes,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: MFA_STATUS_QUERY_KEY });
        },
    });
}

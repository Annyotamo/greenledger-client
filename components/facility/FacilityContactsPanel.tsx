"use client";

import { useState, type FormEvent } from "react";
import { MaterialIcon } from "@/components/icons/MaterialIcon";
import { Authorize } from "@/components/rbac/Authorize";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { CustomSelect } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
    useCreateFacilityContact,
    useDeleteFacilityContact,
    useFacilityContacts,
    useUpdateFacilityContact,
} from "@/lib/facility/hooks";
import {
    CONTACT_ROLE_LABELS,
    type FacilityContact,
    type FacilityContactRole,
} from "@/lib/facility/types";
import { getErrorMessage } from "@/lib/utils/error";

const ROLE_OPTIONS = (Object.keys(CONTACT_ROLE_LABELS) as FacilityContactRole[]).map((key) => ({
    value: key,
    label: CONTACT_ROLE_LABELS[key],
}));

interface FacilityContactsPanelProps {
    facilityId: string;
}

export function FacilityContactsPanel({ facilityId }: FacilityContactsPanelProps) {
    const { data: contacts = [], isLoading, isError } = useFacilityContacts(facilityId, true);
    const createMutation = useCreateFacilityContact(facilityId);
    const updateMutation = useUpdateFacilityContact(facilityId);
    const deleteMutation = useDeleteFacilityContact(facilityId);

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingContact, setEditingContact] = useState<FacilityContact | null>(null);
    const [fullName, setFullName] = useState("");
    const [role, setRole] = useState<FacilityContactRole>("site_manager");
    const [jobTitle, setJobTitle] = useState("");
    const [email, setEmail] = useState("");
    const [phone, setPhone] = useState("");
    const [isPrimary, setIsPrimary] = useState(false);
    const [formError, setFormError] = useState<string | null>(null);

    const openCreate = () => {
        setEditingContact(null);
        setFullName("");
        setRole("site_manager");
        setJobTitle("");
        setEmail("");
        setPhone("");
        setIsPrimary(false);
        setFormError(null);
        setIsModalOpen(true);
    };

    const openEdit = (contact: FacilityContact) => {
        setEditingContact(contact);
        setFullName(contact.fullName);
        setRole(contact.role);
        setJobTitle(contact.jobTitle ?? "");
        setEmail(contact.email ?? "");
        setPhone(contact.phone ?? "");
        setIsPrimary(contact.isPrimary);
        setFormError(null);
        setIsModalOpen(true);
    };

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        if (!fullName.trim()) {
            setFormError("Full name is required.");
            return;
        }
        setFormError(null);
        try {
            if (editingContact) {
                await updateMutation.mutateAsync({
                    contactId: editingContact.id,
                    payload: {
                        fullName: fullName.trim(),
                        role,
                        jobTitle: jobTitle.trim() || null,
                        email: email.trim() || null,
                        phone: phone.trim() || null,
                        isPrimary,
                    },
                });
            } else {
                await createMutation.mutateAsync({
                    fullName: fullName.trim(),
                    role,
                    jobTitle: jobTitle.trim() || null,
                    email: email.trim() || null,
                    phone: phone.trim() || null,
                    isPrimary,
                });
            }
            setIsModalOpen(false);
        } catch (err) {
            setFormError(getErrorMessage(err));
        }
    };

    const handleDelete = async (contactId: string) => {
        try {
            await deleteMutation.mutateAsync(contactId);
        } catch (err) {
            setFormError(getErrorMessage(err));
        }
    };

    return (
        <>
            <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} maxWidthClass="max-w-lg">
                <div className="space-y-5">
                    <div className="flex items-center justify-between">
                        <h3 className="font-display text-headline-sm text-primary">
                            {editingContact ? "Edit Site Contact" : "Add Site Contact"}
                        </h3>
                        <button
                            type="button"
                            onClick={() => setIsModalOpen(false)}
                            className="rounded-full p-1 text-on-surface-variant hover:bg-surface-container-high cursor-pointer">
                            <MaterialIcon name="close" size="sm" />
                        </button>
                    </div>

                    {formError && (
                        <div className="rounded-lg border border-error/30 bg-error-container/20 px-3 py-2 text-xs text-on-error-container">
                            {formError}
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div className="space-y-1.5">
                            <label className="block font-mono text-label-md text-on-surface-variant uppercase">
                                Full Name *
                            </label>
                            <Input
                                value={fullName}
                                onChange={(e) => setFullName(e.target.value)}
                                placeholder="e.g. Rajeshwari Banerjee"
                            />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <label className="block font-mono text-label-md text-on-surface-variant uppercase">
                                    Role *
                                </label>
                                <CustomSelect
                                    options={ROLE_OPTIONS}
                                    value={role}
                                    onChange={(val) => setRole(val as FacilityContactRole)}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <label className="block font-mono text-label-md text-on-surface-variant uppercase">
                                    Job Title
                                </label>
                                <Input
                                    value={jobTitle}
                                    onChange={(e) => setJobTitle(e.target.value)}
                                    placeholder="e.g. Plant Head"
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <label className="block font-mono text-label-md text-on-surface-variant uppercase">
                                    Email
                                </label>
                                <Input
                                    type="email"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    placeholder="name@company.com"
                                />
                            </div>
                            <div className="space-y-1.5">
                                <label className="block font-mono text-label-md text-on-surface-variant uppercase">
                                    Phone
                                </label>
                                <Input
                                    value={phone}
                                    onChange={(e) => setPhone(e.target.value)}
                                    placeholder="+91 98..."
                                />
                            </div>
                        </div>

                        <label className="flex items-center gap-2.5 cursor-pointer pt-1">
                            <input
                                type="checkbox"
                                checked={isPrimary}
                                onChange={(e) => setIsPrimary(e.target.checked)}
                                className="h-4 w-4 rounded border-outline-variant text-secondary focus:ring-secondary"
                            />
                            <span className="font-sans text-body-sm text-on-surface">
                                Set as primary facility contact
                            </span>
                        </label>

                        <div className="flex justify-end gap-2 pt-2">
                            <Button type="button" variant="secondary" onClick={() => setIsModalOpen(false)}>
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                variant="primary"
                                disabled={createMutation.isPending || updateMutation.isPending}>
                                {createMutation.isPending || updateMutation.isPending
                                    ? "Saving..."
                                    : editingContact
                                      ? "Update Contact"
                                      : "Add Contact"}
                            </Button>
                        </div>
                    </form>
                </div>
            </Modal>

            <Card className="overflow-hidden">
                <CardHeader tone="strip">
                    <div className="flex items-center gap-2.5">
                        <MaterialIcon name="contacts" size="sm" className="text-primary" />
                        <h3 className="font-display text-headline-sm text-primary">Site Contacts</h3>
                    </div>
                    <Authorize feature="facilities" level="write">
                        <Button type="button" variant="primary" size="sm" onClick={openCreate}>
                            <MaterialIcon name="add" size="xs" />
                            <span>Add Contact</span>
                        </Button>
                    </Authorize>
                </CardHeader>
                <CardBody className="p-0">
                    <div className="overflow-x-auto">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Name</TableHead>
                                    <TableHead>Role</TableHead>
                                    <TableHead>Email</TableHead>
                                    <TableHead>Phone</TableHead>
                                    <TableHead className="text-right">Actions</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {isLoading ? (
                                    <TableRow>
                                        <TableCell colSpan={5} className="text-center py-8 text-on-surface-variant">
                                            Loading contacts...
                                        </TableCell>
                                    </TableRow>
                                ) : isError ? (
                                    <TableRow>
                                        <TableCell colSpan={5} className="text-center py-8 text-error">
                                            Failed to load contacts.
                                        </TableCell>
                                    </TableRow>
                                ) : contacts.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={5} className="text-center py-8 text-on-surface-variant">
                                            No contacts assigned to this facility yet.
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    contacts.map((contact) => (
                                        <TableRow key={contact.id}>
                                            <TableCell>
                                                <div className="flex items-center gap-2">
                                                    <span className="font-semibold text-primary">
                                                        {contact.fullName}
                                                    </span>
                                                    {contact.isPrimary && (
                                                        <Badge variant="positive" size="sm">
                                                            Primary
                                                        </Badge>
                                                    )}
                                                </div>
                                                {contact.jobTitle && (
                                                    <p className="text-xs text-on-surface-variant">
                                                        {contact.jobTitle}
                                                    </p>
                                                )}
                                            </TableCell>
                                            <TableCell>
                                                <Badge variant="neutral" size="sm">
                                                    {CONTACT_ROLE_LABELS[contact.role] || contact.role}
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="text-on-surface-variant">
                                                {contact.email || "—"}
                                            </TableCell>
                                            <TableCell className="font-mono text-xs text-on-surface-variant">
                                                {contact.phone || "—"}
                                            </TableCell>
                                            <TableCell className="text-right">
                                                <Authorize feature="facilities" level="write">
                                                    <div className="inline-flex items-center gap-1">
                                                        <Button
                                                            type="button"
                                                            variant="ghost"
                                                            size="sm"
                                                            onClick={() => openEdit(contact)}>
                                                            Edit
                                                        </Button>
                                                        <Button
                                                            type="button"
                                                            variant="danger"
                                                            size="sm"
                                                            disabled={deleteMutation.isPending}
                                                            onClick={() => handleDelete(contact.id)}>
                                                            Remove
                                                        </Button>
                                                    </div>
                                                </Authorize>
                                            </TableCell>
                                        </TableRow>
                                    ))
                                )}
                            </TableBody>
                        </Table>
                    </div>
                </CardBody>
            </Card>
        </>
    );
}

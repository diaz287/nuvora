"use client";

import { useState } from "react";
import { Pencil, StickyNote, Trash2 } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadingButton } from "@/components/ui/loading-button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/ui/toast";
import { isApiClientError } from "@/lib/api/errors";
import {
  useCreateCustomerNote,
  useDeleteCustomerNote,
  useUpdateCustomerNote,
} from "../hooks/use-customer-detail";
import type { CustomerNote } from "../types/customer.types";

interface CustomerNotesProps {
  customerId: string;
  notes: CustomerNote[];
  currentUserId?: string;
  userRole?: string;
}

export function CustomerNotes({
  customerId,
  notes,
  currentUserId,
  userRole,
}: CustomerNotesProps) {
  const { toast } = useToast();
  const createNote = useCreateCustomerNote(customerId);
  const updateNote = useUpdateCustomerNote(customerId);
  const deleteNote = useDeleteCustomerNote(customerId);

  const [newContent, setNewContent] = useState("");
  const [contentError, setContentError] = useState<string | null>(null);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<CustomerNote | null>(null);

  const isAdmin = userRole === "OWNER" || userRole === "ADMIN";

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newContent.trim();
    if (!trimmed) {
      setContentError("Note cannot be empty");
      return;
    }

    setContentError(null);
    createNote.mutate(trimmed, {
      onSuccess: () => {
        setNewContent("");
        toast({
          variant: "success",
          title: "Note added",
        });
      },
      onError: (err) => {
        toast({
          variant: "error",
          title: "Failed to add note",
          description: isApiClientError(err) ? err.message : undefined,
        });
      },
    });
  };

  const handleSaveEdit = (noteId: string) => {
    const trimmed = editContent.trim();
    if (!trimmed) return;

    updateNote.mutate(
      { noteId, content: trimmed },
      {
        onSuccess: () => {
          setEditingNoteId(null);
          setEditContent("");
          toast({
            variant: "success",
            title: "Note updated",
          });
        },
        onError: (err) => {
          toast({
            variant: "error",
            title: "Failed to update note",
            description: isApiClientError(err) ? err.message : undefined,
          });
        },
      },
    );
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;

    deleteNote.mutate(deleteTarget.id, {
      onSuccess: () => {
        setDeleteTarget(null);
        toast({
          variant: "success",
          title: "Note deleted",
        });
      },
      onError: (err) => {
        toast({
          variant: "error",
          title: "Failed to delete note",
          description: isApiClientError(err) ? err.message : undefined,
        });
      },
    });
  };

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
      <h2 className="mb-4 text-base font-semibold text-gray-900">Notes</h2>

      <form onSubmit={handleCreate} className="mb-6 space-y-2.5">
        <textarea
          rows={3}
          value={newContent}
          onChange={(e) => {
            setNewContent(e.target.value);
            if (contentError) setContentError(null);
          }}
          placeholder="Write an internal note about this customer..."
          aria-label="New customer note"
          className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
        />
        {contentError && <p className="text-xs text-red-600">{contentError}</p>}
        <div className="flex justify-end">
          <LoadingButton
            type="submit"
            isPending={createNote.isPending}
            loadingText="Adding..."
            disabled={!newContent.trim()}
          >
            Add Note
          </LoadingButton>
        </div>
      </form>

      {notes.length === 0 ? (
        <EmptyState
          icon={StickyNote}
          title="No notes yet"
          description="Keep track of preferences, follow-ups, or order context here."
          className="py-8"
        />
      ) : (
        <div className="space-y-3">
          {notes.map((note) => {
            const canModify = isAdmin || note.userId === currentUserId;
            const isEditing = editingNoteId === note.id;

            return (
              <div
                key={note.id}
                className="rounded-lg border border-gray-200 bg-gray-50 p-4"
              >
                {isEditing ? (
                  <div className="space-y-2.5">
                    <textarea
                      rows={3}
                      value={editContent}
                      onChange={(e) => setEditContent(e.target.value)}
                      className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
                    />
                    <div className="flex justify-end gap-2">
                      <LoadingButton
                        type="button"
                        variant="secondary"
                        disabled={updateNote.isPending}
                        onClick={() => {
                          setEditingNoteId(null);
                          setEditContent("");
                        }}
                      >
                        Cancel
                      </LoadingButton>
                      <LoadingButton
                        type="button"
                        isPending={updateNote.isPending}
                        loadingText="Saving..."
                        disabled={!editContent.trim()}
                        onClick={() => handleSaveEdit(note.id)}
                      >
                        Save
                      </LoadingButton>
                    </div>
                  </div>
                ) : (
                  <>
                    <p className="whitespace-pre-wrap text-sm text-gray-800">
                      {note.content}
                    </p>
                    <div className="mt-3 flex items-center justify-between gap-2 text-xs text-gray-500">
                      <span>
                        {note.user?.name || "Unknown"} ·{" "}
                        {new Date(note.createdAt).toLocaleString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                      {canModify && (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            aria-label="Edit note"
                            onClick={() => {
                              setEditingNoteId(note.id);
                              setEditContent(note.content);
                            }}
                            className="rounded p-1 text-gray-500 hover:bg-gray-200 hover:text-gray-900"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            aria-label="Delete note"
                            onClick={() => setDeleteTarget(note)}
                            className="rounded p-1 text-gray-500 hover:bg-red-100 hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete note?"
        description="This note will be removed from the customer profile."
        confirmLabel="Delete"
        cancelLabel="Cancel"
        destructive
        isPending={deleteNote.isPending}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

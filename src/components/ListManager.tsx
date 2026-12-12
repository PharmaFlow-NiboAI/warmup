"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { trapFocus } from "@/lib/focus";

type ListSummary = {
  id: string;
  name: string;
  openCount: number;
  totalCount: number;
  createdAt: string;
};

type ApiErrorResponse = { error?: { message?: string; fields?: Record<string, string> } };

type ApiFailure = { message: string; fields?: Record<string, string> };

async function getApiFailure(response: Response): Promise<ApiFailure> {
  const data = (await response.json().catch(() => null)) as ApiErrorResponse | null;
  return {
    message: data?.error?.message ?? "Something went wrong. Please try again.",
    fields: data?.error?.fields,
  };
}

async function getErrorMessage(response: Response) {
  const data = (await response.json().catch(() => null)) as ApiErrorResponse | null;
  return data?.error?.message ?? "Something went wrong. Please try again.";
}

export default function ListManager({ initialLists }: { initialLists: ListSummary[] }) {
  const [lists, setLists] = useState(initialLists);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");
  const [nameError, setNameError] = useState("");
  const nameInputRef = useRef<HTMLInputElement>(null);

  async function createList(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setFormError("");
      setNameError("Enter a list name");
      return;
    }

    setBusy(true);
    setFormError("");
    setNameError("");
    try {
      const response = await fetch("/api/lists", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: trimmedName }),
      });
      if (!response.ok) {
        const failure = await getApiFailure(response);
        const fieldMessage = failure.fields?.name;
        setNameError(fieldMessage ?? "");
        setFormError(fieldMessage === failure.message ? "" : failure.message);
        return;
      }
      const data = (await response.json().catch(() => null)) as { list?: ListSummary } | null;
      const createdList = data?.list;

      if (!createdList) {
        setFormError("The server returned an invalid list response.");
        return;
      }

      setLists((currentLists) => [
        ...currentLists,
        {
          ...createdList,
          openCount: createdList.openCount ?? 0,
          totalCount: createdList.totalCount ?? 0,
        },
      ]);
      setName("");
      nameInputRef.current?.focus();
    } catch {
      setNameError("");
      setFormError("Couldn't reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="list-manager">
      <form className="create-list card" onSubmit={createList} noValidate>
        <div className="create-list-heading">
          <h2>Create a new list</h2>
          <p className="muted">Keep your tasks organized by area.</p>
        </div>
        <div className="create-list-controls">
          <div className="field create-list-field">
            <label htmlFor="new-list-name">List name</label>
            <input
              id="new-list-name"
              ref={nameInputRef}
              type="text"
              placeholder="e.g. Home projects"
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                setFormError("");
                setNameError("");
              }}
              aria-invalid={!!nameError || !!formError}
              aria-describedby={[nameError ? "new-list-name-error" : "", formError ? "new-list-error" : ""].filter(Boolean).join(" ") || undefined}
              readOnly={busy}
            />
          </div>
          <button type="submit" className="button primary create-list-button" disabled={busy}>
            {busy ? "Creating…" : "Create list"}
          </button>
        </div>
        {nameError && (
          <p id="new-list-name-error" className="field-error" role="alert">
            {nameError}
          </p>
        )}
        {formError && (
          <p id="new-list-error" className="field-error" role="alert">
            {formError}
          </p>
        )}
      </form>

      {lists.length === 0 ? (
        <section className="empty-state card" aria-labelledby="empty-lists-title">
          <div className="empty-state-icon" aria-hidden="true">☷</div>
          <h2 id="empty-lists-title">A beautifully blank slate</h2>
          <p className="muted">Create your first list above, then add the small steps that move things forward.</p>
        </section>
      ) : (
        <ul className="list-cards" aria-label="Your lists">
          {lists.map((list) => (
            <ListCard
              key={list.id}
              list={list}
              onDeleted={() => {
                setLists((currentLists) => currentLists.filter((currentList) => currentList.id !== list.id));
              }}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function ListCard({
  list,
  onDeleted,
}: {
  list: ListSummary;
  onDeleted: () => void;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState(list.name);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const deleteTriggerRef = useRef<HTMLButtonElement>(null);
  const deleteConfirmRef = useRef<HTMLButtonElement>(null);
  const wasConfirmingDelete = useRef(false);

  useEffect(() => {
    if (confirmingDelete) deleteConfirmRef.current?.focus();
    else if (wasConfirmingDelete.current) deleteTriggerRef.current?.focus();
    wasConfirmingDelete.current = confirmingDelete;
  }, [confirmingDelete]);

  async function renameList(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedName = editName.trim();
    if (!trimmedName) {
      setError("Enter a list name");
      return;
    }

    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/lists/${list.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: trimmedName }),
      });
      if (!response.ok) throw new Error(await getErrorMessage(response));
      setEditName(trimmedName);
      setEditing(false);
      router.refresh();
    } catch (renameError) {
      setError(renameError instanceof Error ? renameError.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteList() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/lists/${list.id}`, { method: "DELETE" });
      if (!response.ok) throw new Error(await getErrorMessage(response));
      onDeleted();
      router.refresh();
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Something went wrong. Please try again.");
      setConfirmingDelete(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="list-card-item">
      <article className="card list-card">
        {editing ? (
          <form
            className="rename-form"
            onSubmit={renameList}
            noValidate
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                event.preventDefault();
                setEditing(false);
                setError("");
              }
            }}
          >
            <div className="field">
              <label className="inline-field-label" htmlFor={`rename-list-${list.id}`}>Rename {list.name}</label>
              <input
                id={`rename-list-${list.id}`}
                type="text"
                value={editName}
                onChange={(event) => setEditName(event.target.value)}
                aria-invalid={!!error}
                aria-describedby={error ? `list-error-${list.id}` : undefined}
                disabled={busy}
                autoFocus
              />
            </div>
            <button type="submit" className="button primary" disabled={busy}>Save</button>
            <button type="button" className="button ghost" onClick={() => { setEditing(false); setError(""); }} disabled={busy}>
              Cancel
            </button>
          </form>
        ) : (
          <>
            <Link href={`/lists/${list.id}`} className="list-card-link">
              <span className="list-icon" aria-hidden="true">☷</span>
              <span className="list-card-content">
                <span className="list-name">{list.name}</span>
                <span className="muted list-count">{list.openCount} open {list.openCount === 1 ? "item" : "items"}</span>
              </span>
              <span className="list-arrow" aria-hidden="true">›</span>
            </Link>
            <div className="list-actions" aria-label={`Actions for ${list.name}`}>
              <button type="button" className="button ghost" onClick={() => setEditing(true)} disabled={busy}>
                Rename list
              </button>
              <button ref={deleteTriggerRef} type="button" className="button ghost danger-text" onClick={() => setConfirmingDelete(true)} disabled={busy}>
                Delete list
              </button>
            </div>
          </>
        )}

        {error && !confirmingDelete && (
          <p id={`list-error-${list.id}`} className="field-error" role="alert">{error}</p>
        )}
      </article>
      {confirmingDelete && (
        <div className="dialog-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget && !busy) setConfirmingDelete(false);
        }}>
          <div
            className="delete-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby={`delete-title-${list.id}`}
            aria-describedby={`delete-description-${list.id}`}
            onKeyDown={(event) => {
              trapFocus(event);
              if (event.key === "Escape" && !busy) {
                event.preventDefault();
                setConfirmingDelete(false);
              }
            }}
          >
            <div className="delete-dialog-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" focusable="false">
                <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
              </svg>
            </div>
            <h2 id={`delete-title-${list.id}`}>Delete “{list.name}”?</h2>
            <p id={`delete-description-${list.id}`} className="muted">This permanently deletes the list and every task inside it.</p>
            {error && <p className="error" role="alert">{error}</p>}
            <div className="dialog-actions">
              <button type="button" className="button ghost" onClick={() => setConfirmingDelete(false)} disabled={busy}>
                Cancel
              </button>
              <button ref={deleteConfirmRef} type="button" className="button danger" onClick={deleteList} disabled={busy}>
                {busy ? "Deleting…" : "Delete list"}
              </button>
            </div>
          </div>
        </div>
      )}
    </li>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { trapFocus } from "@/lib/focus";
import { frontendMocksEnabled } from "@/lib/frontend-mocks";

type Item = { id: string; text: string; done: boolean };
type Filter = "all" | "open" | "done";
type ApiErrorResponse = { error?: { message?: string; fields?: Record<string, string> } };

export default function ItemManager({ listId, initialItems = [] }: { listId: string; initialItems?: Item[] }) {
  const [items, setItems] = useState(initialItems);
  const [text, setText] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fieldError, setFieldError] = useState("");
  const [confirmingClear, setConfirmingClear] = useState(false);
  const [clearBusy, setClearBusy] = useState(false);
  const [clearError, setClearError] = useState("");
  const [loading, setLoading] = useState(false);
  const clearTriggerRef = useRef<HTMLButtonElement>(null);
  const clearConfirmRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (confirmingClear) clearConfirmRef.current?.focus();
    else clearTriggerRef.current?.focus();
  }, [confirmingClear]);

  useEffect(() => {
    if (frontendMocksEnabled) return;
    let cancelled = false;
    async function loadItems() {
      setLoading(true);
      try {
        const response = await fetch(`/api/lists/${listId}/items`);
        const data = (await response.json().catch(() => null)) as { items?: Item[]; error?: ApiErrorResponse["error"] } | null;
        if (!response.ok) throw new Error(data?.error?.message ?? "Unable to load items. Please try again.");
        if (!data?.items) throw new Error("The server returned an invalid items response.");
        if (!cancelled) setItems(data.items);
      } catch (loadError) {
        if (!cancelled) setError(loadError instanceof Error ? loadError.message : "Unable to load items. Please try again.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void loadItems();
    return () => { cancelled = true; };
  }, [listId]);
  const openCount = items.filter((item) => !item.done).length;
  const completedCount = items.length - openCount;
  const visibleItems = items
    .filter((item) => filter === "all" || (filter === "open" ? !item.done : item.done))
    .sort((first, second) => filter === "all" ? Number(first.done) - Number(second.done) : 0);

  async function clearCompleted() {
    const completedItems = items.filter((item) => item.done);
    if (!completedItems.length) return;

    setClearBusy(true);
    setClearError("");
    const results = await Promise.allSettled(completedItems.map(async (item) => {
      if (frontendMocksEnabled) {
        await new Promise((resolve) => window.setTimeout(resolve, 350));
        return item.id;
      }

      const response = await fetch(`/api/items/${item.id}`, { method: "DELETE" });
      const data = (await response.json().catch(() => null)) as { error?: ApiErrorResponse["error"] } | null;
      if (!response.ok) throw new Error(data?.error?.message ?? "Something went wrong. Please try again.");
      return item.id;
    }));

    const deletedIds = results.flatMap((result) => result.status === "fulfilled" ? [result.value] : []);
    const failedCount = results.length - deletedIds.length;
    setItems((currentItems) => currentItems.filter((item) => !deletedIds.includes(item.id)));
    setClearBusy(false);
    setConfirmingClear(false);
    if (failedCount) {
      setClearError(`${deletedIds.length} completed ${deletedIds.length === 1 ? "item was" : "items were"} deleted, but ${failedCount} could not be deleted. The remaining items are still shown.`);
    }
  }

  async function addItem(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedText = text.trim();
    if (!trimmedText) { setError(""); setFieldError("Enter some text"); return; }
    setBusy(true); setError(""); setFieldError("");
    try {
      let item: Item;
      // Temporary frontend mock until POST /api/lists/:listId/items is implemented.
      if (frontendMocksEnabled) {
        await new Promise((resolve) => window.setTimeout(resolve, 350));
        item = { id: crypto.randomUUID(), text: trimmedText, done: false };
      } else {
        const response = await fetch(`/api/lists/${listId}/items`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ text: trimmedText }),
        });
        const data = (await response.json().catch(() => null)) as { item?: Item; error?: ApiErrorResponse["error"] } | null;
        if (!response.ok) {
          const message = data?.error?.message ?? "Something went wrong. Please try again.";
          const fieldMessage = data?.error?.fields?.text;
          setFieldError(fieldMessage ?? "");
          setError(fieldMessage === message ? "" : message);
          return;
        }
        if (!data?.item) {
          setError("The server returned an invalid item response.");
          return;
        }
        item = data.item;
      }
      setItems((currentItems) => [...currentItems, item]);
      setText("");
    } catch { setError("Couldn't reach the server. Check your connection and try again."); setFieldError(""); }
    finally { setBusy(false); }
  }

  return (
    <section className="item-manager" aria-label="List items">
      <div className="list-summary" aria-live="polite">{openCount} {openCount === 1 ? "item" : "items"} open</div>
      <form className="add-item card" onSubmit={addItem} noValidate>
        <h2>Add an item</h2>
        <div className="add-item-controls">
          <div className="field add-item-field">
            <label htmlFor="new-item-text">Item</label>
            <input id="new-item-text" type="text" value={text} placeholder="What needs doing?" onChange={(event) => { setText(event.target.value); setError(""); setFieldError(""); }} aria-invalid={!!error || !!fieldError} aria-describedby={[fieldError ? "new-item-field-error" : "", error ? "new-item-error" : ""].filter(Boolean).join(" ") || undefined} disabled={busy} />
          </div>
          <button type="submit" className="button primary add-item-button" disabled={busy}>{busy ? "Adding…" : "Add item"}</button>
        </div>
        {fieldError && <p id="new-item-field-error" className="field-error" role="alert">{fieldError}</p>}
        {error && <p id="new-item-error" className="field-error" role="alert">{error}</p>}
      </form>
      <div className="item-toolbar">
        <div className="filter-tabs" role="group" aria-label="Filter items">
          {(["all", "open", "done"] as Filter[]).map((option) => <button key={option} type="button" className="filter-tab" aria-pressed={filter === option} onClick={() => setFilter(option)}>{option[0].toUpperCase() + option.slice(1)}</button>)}
        </div>
        <button ref={clearTriggerRef} type="button" className="button ghost clear-completed" onClick={() => { setClearError(""); setConfirmingClear(true); }} disabled={!completedCount || clearBusy}>{clearBusy ? "Clearing…" : `Clear completed (${completedCount})`}</button>
      </div>
      {clearError && <p className="error clear-error" role="alert">{clearError}</p>}
      {loading ? (
        <section className="item-empty card" aria-live="polite"><p className="muted">Loading items…</p></section>
      ) : visibleItems.length === 0 ? (
        <section className="item-empty card" aria-live="polite">
          <div className="item-empty-icon" aria-hidden="true">✓</div>
          <h2>{items.length === 0 ? "Nothing here yet" : `No ${filter} items`}</h2>
          <p className="muted">{items.length === 0 ? "Add your first item above." : "Try another filter to see more."}</p>
        </section>
      ) : (
        <ul className="item-list" aria-label="Items">
          {visibleItems.map((item) => <ItemRow key={item.id} item={item} onEdited={(updatedItem) => setItems((currentItems) => currentItems.map((currentItem) => currentItem.id === updatedItem.id ? updatedItem : currentItem))} onDeleted={(id) => setItems((currentItems) => currentItems.filter((currentItem) => currentItem.id !== id))} />)}
        </ul>
      )}
      {confirmingClear && (
        <div className="dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !clearBusy) setConfirmingClear(false); }}>
          <div className="delete-dialog" role="dialog" aria-modal="true" aria-labelledby="clear-completed-title" aria-describedby="clear-completed-description" onKeyDown={(event) => { trapFocus(event); if (event.key === "Escape" && !clearBusy) { event.preventDefault(); setConfirmingClear(false); } }}>
            <div className="delete-dialog-icon" aria-hidden="true">✓</div>
            <h2 id="clear-completed-title">Clear completed items?</h2>
            <p id="clear-completed-description" className="muted">This permanently deletes {completedCount} completed {completedCount === 1 ? "item" : "items"}.</p>
            <div className="dialog-actions">
              <button type="button" className="button ghost" onClick={() => setConfirmingClear(false)} disabled={clearBusy}>Cancel</button>
              <button ref={clearConfirmRef} type="button" className="button danger" onClick={clearCompleted} disabled={clearBusy}>{clearBusy ? "Clearing…" : "Clear completed"}</button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function ItemRow({ item, onEdited, onDeleted }: { item: Item; onEdited: (item: Item) => void; onDeleted: (id: string) => void }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(item.text);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const deleteTriggerRef = useRef<HTMLButtonElement>(null);
  const deleteConfirmRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (confirmingDelete) deleteConfirmRef.current?.focus();
    else deleteTriggerRef.current?.focus();
  }, [confirmingDelete]);

  async function deleteItem() {
    setBusy(true);
    setError("");
    try {
      if (frontendMocksEnabled) {
        await new Promise((resolve) => window.setTimeout(resolve, 350));
      } else {
        const response = await fetch(`/api/items/${item.id}`, { method: "DELETE" });
        const data = (await response.json().catch(() => null)) as { error?: ApiErrorResponse["error"] } | null;
        if (!response.ok) {
          setError(data?.error?.message ?? "Something went wrong. Please try again.");
          return;
        }
      }
      onDeleted(item.id);
    } catch {
      setError("Couldn't reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
      setConfirmingDelete(false);
    }
  }

  async function toggleItem() {
    setBusy(true);
    setError("");
    try {
      let updatedItem: Item;
      if (frontendMocksEnabled) {
        await new Promise((resolve) => window.setTimeout(resolve, 350));
        updatedItem = { ...item, done: !item.done };
      } else {
        const response = await fetch(`/api/items/${item.id}`, {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ done: !item.done }),
        });
        const data = (await response.json().catch(() => null)) as { item?: Item; error?: ApiErrorResponse["error"] } | null;
        if (!response.ok) {
          setError(data?.error?.message ?? "Something went wrong. Please try again.");
          return;
        }
        if (!data?.item) { setError("The server returned an invalid item response."); return; }
        updatedItem = data.item;
      }
      onEdited(updatedItem);
    } catch {
      setError("Couldn't reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function saveEdit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedText = text.trim();
    if (!trimmedText) { setError("Enter some text"); return; }
    setBusy(true);
    setError("");
    try {
      let updatedItem: Item;
      // Temporary frontend mock until PATCH /api/items/:itemId is implemented.
      if (frontendMocksEnabled) {
        await new Promise((resolve) => window.setTimeout(resolve, 350));
        updatedItem = { ...item, text: trimmedText };
      } else {
        const response = await fetch(`/api/items/${item.id}`, {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ text: trimmedText }),
        });
        const data = (await response.json().catch(() => null)) as { item?: Item; error?: ApiErrorResponse["error"] } | null;
        if (!response.ok) {
          setError(data?.error?.fields?.text ?? data?.error?.message ?? "Something went wrong. Please try again.");
          return;
        }
        if (!data?.item) { setError("The server returned an invalid item response."); return; }
        updatedItem = data.item;
      }
      onEdited(updatedItem);
      setText(updatedItem.text);
      setEditing(false);
    } catch {
      setError("Couldn't reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className={`item card${item.done ? " done" : ""}`}>
      {editing ? (
        <form className="item-edit-form" onSubmit={saveEdit} onKeyDown={(event) => { if (event.key === "Escape" && !busy) { event.preventDefault(); setText(item.text); setError(""); setEditing(false); } }} noValidate>
          <label htmlFor={`edit-item-${item.id}`}>Edit {item.text}</label>
          <input id={`edit-item-${item.id}`} type="text" value={text} onChange={(event) => { setText(event.target.value); setError(""); }} aria-invalid={!!error} aria-describedby={error ? `edit-item-error-${item.id}` : undefined} disabled={busy} autoFocus />
          <button type="submit" className="button primary" disabled={busy}>{busy ? "Saving…" : "Save"}</button>
          <button type="button" className="button ghost" onClick={() => { setText(item.text); setError(""); setEditing(false); }} disabled={busy}>Cancel</button>
          {error && <p id={`edit-item-error-${item.id}`} className="field-error" role="alert">{error}</p>}
        </form>
      ) : <>
        <input type="checkbox" className="item-check" checked={item.done} aria-label={item.done ? `Mark ${item.text} as open` : `Mark ${item.text} as done`} aria-busy={busy} onChange={toggleItem} disabled={busy} />
        <span className="item-text">{item.text}</span>
        <div className="item-actions"><button type="button" className="button ghost" onClick={() => setEditing(true)} disabled={busy}>Edit item</button><button ref={deleteTriggerRef} type="button" className="button ghost danger-text" onClick={() => setConfirmingDelete(true)} disabled={busy}>Delete item</button></div>
        {error && <p className="field-error item-error" role="alert">{error}</p>}
      </>}
      {confirmingDelete && (
        <div className="dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) setConfirmingDelete(false); }}>
          <div className="delete-dialog item-delete-dialog" role="dialog" aria-modal="true" aria-labelledby={`delete-item-title-${item.id}`} aria-describedby={`delete-item-description-${item.id}`} onKeyDown={(event) => { trapFocus(event); if (event.key === "Escape" && !busy) { event.preventDefault(); setConfirmingDelete(false); } }}>
            <div className="delete-dialog-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" focusable="false"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></svg>
            </div>
            <h2 id={`delete-item-title-${item.id}`}>Delete “{item.text}”?</h2>
            <p id={`delete-item-description-${item.id}`} className="muted">This permanently deletes this item.</p>
            {error && <p className="error" role="alert">{error}</p>}
            <div className="dialog-actions">
              <button type="button" className="button ghost" onClick={() => setConfirmingDelete(false)} disabled={busy}>Cancel deletion</button>
              <button ref={deleteConfirmRef} type="button" className="button danger" onClick={deleteItem} disabled={busy}>{busy ? "Deleting…" : "Delete item"}</button>
            </div>
          </div>
        </div>
      )}
    </li>
  );
}

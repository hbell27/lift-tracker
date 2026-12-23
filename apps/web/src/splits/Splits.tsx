import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { SplitChange } from "@lift-tracker/contracts";
import { ApiError } from "../api";
import { ExercisePanel } from "../archive/Archive";
import { listExercises } from "../archive/requests";
import { listSplits, changeSplit } from "./requests";

export function Splits() {
  const client = useQueryClient();
  const state = useQuery({ queryKey: ["splits"], queryFn: ({ signal }) => listSplits(signal) });
  const exercises = useQuery({
    queryKey: ["exercises"],
    queryFn: ({ signal }) => listExercises(signal),
  });
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<string>();
  const [menu, setMenu] = useState<string>();
  const [creating, setCreating] = useState(false);
  const confirmDelete = useRef<HTMLDialogElement>(null);
  const change = useMutation({
    mutationFn: changeSplit,
    onSuccess: async (data, input) => {
      await client.cancelQueries({ queryKey: ["splits"] });
      if (input.action === "place") {
        await client.invalidateQueries({ queryKey: ["exercises"] });
        setSearch("");
      }
      setCreating(false);
      client.setQueryData(["splits"], data);
    },
  });
  function save(input: SplitChange) {
    setMenu(undefined);
    if (!change.isPending) change.mutate(input);
  }
  if (state.isError || exercises.isError)
    return (
      <p role="alert">
        Could not load your split. <a href="/">Retry</a>
      </p>
    );
  if (!state.data || !exercises.data) return <p role="status">Loading split…</p>;
  const { currentId, splits } = state.data;
  const id = creating ? null : currentId;
  const query = search.trim().normalize("NFC").toLowerCase();
  const matches = query
    ? exercises.data.filter((e) => e.name.normalize("NFC").toLowerCase().includes(query))
    : [];
  const split = splits.find((s) => s.id === id);
  const rows = split?.days[0]?.placements ?? [];
  const byId = new Map(exercises.data.map((e) => [e.id, e]));
  const active = byId.get(rows.find((row) => row.id === selected)?.exerciseId ?? "");
  function move(from: number, to: number) {
    if (!id || !rows[from] || !rows[to]) return;
    const order = rows.map((row) => row.id);
    order.splice(from, 1);
    order.splice(to, 0, rows[from].id);
    save({ action: "reorder", id, order });
  }
  return (
    <main className="mx-auto max-w-6xl px-5 py-10 sm:px-9">
      <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-bold tracking-tight">Current split</h1>
        <div className="flex flex-wrap items-center gap-3">
          <select
            className="field max-w-60"
            aria-label="Saved splits"
            disabled={change.isPending}
            value={id ?? ""}
            onChange={(e) => save({ action: "select", id: e.target.value })}
          >
            {!id && <option value="">New split</option>}
            {splits.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <button
            className="secondary"
            disabled={change.isPending}
            onClick={() => {
              setCreating(true);
              setSelected(undefined);
              setSearch("");
              setMenu(undefined);
              change.reset();
            }}
          >
            New split
          </button>
          {id && (
            <>
              <button
                className="secondary text-red-700"
                disabled={change.isPending}
                onClick={() => confirmDelete.current?.showModal()}
              >
                Delete split
              </button>
              <dialog
                key={id}
                ref={confirmDelete}
                className="panel m-auto w-full max-w-md p-6 backdrop:bg-slate-900/40"
                aria-labelledby="delete-title"
              >
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const nextId = String(new FormData(e.currentTarget).get("next") ?? "") || null;
                    confirmDelete.current?.close();
                    save({ action: "delete", id, nextId });
                  }}
                >
                  <h2 id="delete-title" className="text-xl font-bold wrap-anywhere">
                    Delete {split?.name}?
                  </h2>
                  <p className="my-4">
                    This removes all days, rows and their saved values. Your exercises and logged
                    history will be preserved.
                  </p>
                  <label className="text-sm font-semibold">
                    Open after deletion
                    <select className="field mt-2 w-full" name="next">
                      <option value="">Empty unnamed split</option>
                      {splits
                        .filter((s) => s.id !== id)
                        .map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                    </select>
                  </label>
                  <div className="mt-6 flex justify-end gap-3">
                    <button
                      type="button"
                      className="secondary"
                      onClick={() => confirmDelete.current?.close()}
                    >
                      Cancel
                    </button>
                    <button className="rounded-lg bg-red-700 px-4 py-2 font-semibold text-white">
                      Delete split
                    </button>
                  </div>
                </form>
              </dialog>
            </>
          )}
          {id && (
            <button
              className="secondary"
              disabled={change.isPending}
              onClick={() => save({ action: "duplicate", id })}
            >
              Duplicate
            </button>
          )}
        </div>
      </div>
      {change.isError && (
        <p className="mb-4 text-red-700" role="alert">
          {change.error instanceof ApiError
            ? change.error.message
            : "Could not save split. Try again."}
        </p>
      )}
      <div className="grid items-start gap-6 md:grid-cols-[40%_1fr]">
        <fieldset disabled={change.isPending} className="panel min-w-0">
          <div className="border-b border-slate-200 p-5">
            <label className="block text-sm font-semibold">
              Split name
              <input
                key={split?.name ?? ""}
                className="field mt-2 w-full text-lg"
                defaultValue={split?.name ?? ""}
                placeholder="Name your split"
                onKeyDown={(e) => {
                  if (e.key === "Enter") e.currentTarget.blur();
                }}
                onBlur={(e) => {
                  const name = e.currentTarget.value.trim();
                  e.currentTarget.value = split?.name ?? "";
                  if (name !== (split?.name ?? ""))
                    save(id ? { action: "rename", id, name } : { action: "create", name });
                }}
              />
            </label>
          </div>
          <ol className="divide-y divide-slate-100">
            {rows.map((row, index) => {
              const name = byId.get(row.exerciseId)?.name;
              return (
                <li
                  key={row.id}
                  className="cursor-grab px-4 py-2 active:cursor-grabbing"
                  draggable={!change.isPending}
                  onDragStart={(e) => e.dataTransfer.setData("application/x-placement", row.id)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const source = e.dataTransfer.getData("application/x-placement");
                    move(
                      rows.findIndex((item) => item.id === source),
                      index,
                    );
                  }}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-slate-500">{index + 1}</span>
                    <button
                      aria-pressed={selected === row.id}
                      className="flex-1 rounded-lg p-3 text-left font-semibold wrap-anywhere hover:bg-slate-50 aria-pressed:bg-blue-50 aria-pressed:text-blue-800"
                      onClick={() => setSelected(row.id)}
                    >
                      {name}
                    </button>
                    <button
                      className="px-3 py-2 text-xl"
                      aria-label={"Options for " + name}
                      aria-expanded={menu === row.id}
                      onClick={() => setMenu(menu === row.id ? undefined : row.id)}
                    >
                      ⋮
                    </button>
                  </div>
                  {menu === row.id && id && (
                    <div className="flex flex-wrap justify-end gap-4 py-2 text-sm font-semibold text-blue-800">
                      <button disabled={!index} onClick={() => move(index, index - 1)}>
                        Move up
                      </button>
                      <button
                        disabled={index === rows.length - 1}
                        onClick={() => move(index, index + 1)}
                      >
                        Move down
                      </button>
                      <button
                        className="text-red-700"
                        onClick={() => save({ action: "remove", id, placementId: row.id })}
                      >
                        Remove
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
          <div className="border-t border-slate-200 p-5">
            <label className="text-sm font-semibold">
              Find exercise
              <input
                className="field mt-2 w-full"
                placeholder="Search or create an exercise"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
            {matches.map((exercise) => (
              <button
                className="mt-2 block w-full rounded-lg bg-slate-50 p-3 text-left font-medium wrap-anywhere hover:bg-blue-50"
                key={exercise.id}
                onClick={() => save({ action: "place", id, exercise: { id: exercise.id } })}
              >
                Add {exercise.name}
              </button>
            ))}
            {query && !matches.some((e) => e.name.normalize("NFC").toLowerCase() === query) && (
              <button
                className="mt-3 rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white"
                onClick={() => save({ action: "place", id, exercise: { name: search } })}
              >
                Create and add
              </button>
            )}
          </div>
        </fieldset>
        {active ? (
          <ExercisePanel key={active.id} exercise={active} />
        ) : (
          <section className="blueprint rounded-2xl p-8 text-white">
            <h2 className="text-2xl font-bold">
              {rows.length ? "Choose an exercise" : "Add your first exercise"}
            </h2>
            <p className="mt-3">
              Select a row to log a lift and see its history across all splits.
            </p>
          </section>
        )}
      </div>
    </main>
  );
}

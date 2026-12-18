import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router";
import type { Exercise } from "@lift-tracker/contracts";
import { ApiError } from "../api";
import { addExercise, listExercises, getHistory } from "./requests";
import { EntryForm } from "./EntryForm";
import { Barbell } from "./Barbell";

function NewExercise({ onSelect }: { onSelect: (id: string) => void }) {
  const client = useQueryClient();
  const [name, setName] = useState("");
  const create = useMutation({
    mutationFn: addExercise,
    onSuccess(exercise) {
      client.setQueryData<Exercise[]>(["exercises"], (items = []) => [...items, exercise]);
      onSelect(exercise.id);
      setName("");
      return client.invalidateQueries({ queryKey: ["exercises"] });
    },
  });
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (name.trim() && !create.isPending) create.mutate(name.trim());
      }}
    >
      <label className="mb-2 block text-sm font-semibold" htmlFor="exercise-name">
        Exercise name
      </label>
      <div className="flex gap-2">
        <input
          id="exercise-name"
          className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2.5"
          placeholder="e.g. Bench press"
          required
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            create.reset();
          }}
          disabled={create.isPending}
        />
        <button
          className="rounded-lg bg-blue-700 px-4 font-semibold text-white hover:bg-blue-800"
          disabled={!name.trim() || create.isPending}
        >
          Add
        </button>
      </div>
      {create.isError && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {create.error instanceof ApiError
            ? create.error.message
            : "Could not save the exercise. Try again."}
        </p>
      )}
    </form>
  );
}

function ExercisePanel({ exercise }: { exercise: Exercise }) {
  const { id, name } = exercise;
  const history = useQuery({
    queryKey: ["history", id],
    queryFn: ({ signal }) => getHistory(id, signal),
    retry: false,
  });
  if (history.isPending) return <p role="status">Loading history…</p>;
  if (history.isError)
    return (
      <p role="alert">
        Could not load history.{" "}
        <button className="underline" onClick={() => void history.refetch()}>
          Retry
        </button>
      </p>
    );
  const { entries, unit } = history.data;
  return (
    <div className="min-w-0 space-y-6">
      <EntryForm exercise={exercise} unit={unit} />
      <section className="panel">
        <h2 className="border-b border-slate-200 px-6 py-5 text-xl font-bold tracking-tight">
          History
        </h2>
        {entries.length === 0 ? (
          <p className="p-6 text-slate-600">No entries yet. Submit a lift to start your history.</p>
        ) : (
          <table className="w-full text-right tabular-nums" aria-label={name + " history"}>
            <thead className="bg-slate-50 text-sm text-slate-600">
              <tr>
                <th>Date</th>
                <th>Sets</th>
                <th>Reps</th>
                <th>Weight</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry) => (
                <tr key={entry.id}>
                  <td>
                    <time dateTime={entry.performanceDate}>{entry.performanceDate}</time>
                  </td>
                  <td>{entry.sets}</td>
                  <td>{entry.reps}</td>
                  <td className="font-bold">
                    {entry.weight} {unit}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}

export function Archive() {
  const exercises = useQuery({
    queryKey: ["exercises"],
    queryFn: ({ signal }) => listExercises(signal),
    retry: false,
  });
  const [params, setParams] = useSearchParams();
  const select = (id: string) => setParams({ exercise: id });
  const active =
    exercises.data?.find((e) => e.id === params.get("exercise")) ?? exercises.data?.[0];
  return (
    <>
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5 sm:px-9">
          <a href="/" className="flex items-center gap-3 text-xl font-extrabold tracking-tight">
            <span className="grid size-10 place-items-center rounded-xl bg-blue-700 text-white">
              <Barbell width={32} />
            </span>
            Lift Tracker
          </a>
          <a className="text-sm font-medium text-slate-600 hover:underline" href="/status">
            System status ↗
          </a>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-5 py-9 sm:px-9 sm:py-14">
        {exercises.isPending ? (
          <p role="status">Loading exercises…</p>
        ) : exercises.isError ? (
          <p role="alert">
            Could not load exercises.{" "}
            <button className="underline" onClick={() => void exercises.refetch()}>
              Retry
            </button>
          </p>
        ) : !active ? (
          <section className="panel mx-auto mt-4 max-w-lg">
            <div className="blueprint grid h-44 place-items-center text-white">
              <Barbell width={240} />
            </div>
            <div className="p-7 sm:p-10">
              <h1 className="text-3xl font-bold tracking-tight">Add your first exercise</h1>
              <p className="mt-3 mb-7 text-slate-600">
                Log sets, reps and weight to track your progress over time.
              </p>
              <NewExercise onSelect={select} />
            </div>
          </section>
        ) : (
          <>
            <h1 className="mb-7 text-3xl font-bold tracking-tight sm:text-4xl">Exercise archive</h1>
            <div className="grid items-start gap-6 md:grid-cols-[32%_1fr]">
              <aside className="panel">
                <h2 className="px-5 pt-5 text-lg font-bold">Exercises</h2>
                <div className="max-h-64 space-y-1 overflow-y-auto p-3 md:max-h-96">
                  {exercises.data.map((e) => (
                    <button
                      key={e.id}
                      aria-pressed={e.id === active.id}
                      onClick={() => select(e.id)}
                      className="block w-full rounded-lg px-3 py-3 text-left font-medium wrap-anywhere hover:bg-slate-50 aria-pressed:bg-blue-50 aria-pressed:font-bold aria-pressed:text-blue-800"
                    >
                      {e.name}
                    </button>
                  ))}
                </div>
                <div className="border-t border-slate-200 p-5">
                  <NewExercise onSelect={select} />
                </div>
              </aside>
              <ExercisePanel key={active.id} exercise={active} />
            </div>
          </>
        )}
      </main>
    </>
  );
}

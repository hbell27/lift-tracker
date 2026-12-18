import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { liftSchema, type Exercise, type History, type Submission } from "@lift-tracker/contracts";
import { ApiError } from "../api";
import { submitEntry } from "./requests";
import { Barbell } from "./Barbell";

export function EntryForm({ exercise, unit }: { exercise: Exercise; unit: History["unit"] }) {
  const client = useQueryClient();
  const dialog = useRef<HTMLDialogElement>(null);
  const busy = useRef(false);
  const [confirmation, setConfirmation] = useState<Submission>();
  const [message, setMessage] = useState("");
  const submit = useMutation({
    mutationFn: (data: Submission) => submitEntry(exercise.id, data),
    onSuccess: async () => {
      setMessage("Entry saved.");
      await client.invalidateQueries({ queryKey: ["history", exercise.id] });
    },
    onError: (error, data) => {
      if (error instanceof ApiError && error.code === "CONFIRM_SAME_DAY" && error.confirmDate) {
        setConfirmation({ ...data, confirmDate: error.confirmDate });
        dialog.current?.showModal();
      } else setMessage("Could not save the entry. Check your values and try again.");
    },
    onSettled: () => {
      busy.current = false;
    },
  });
  function save(input: Submission) {
    if (busy.current) return;
    busy.current = true;
    setMessage("");
    submit.mutate(input);
  }
  return (
    <section className="blueprint rounded-2xl p-6 text-white sm:p-8">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-2xl font-bold tracking-tight wrap-anywhere sm:text-3xl">
          {exercise.name}
        </h2>
        <div className="hidden sm:block">
          <Barbell width={90} />
        </div>
      </div>
      <form
        className="mt-7"
        onChange={() => setMessage("")}
        onSubmit={(e) => {
          e.preventDefault();
          if (busy.current || dialog.current?.open) return;
          const fields = new FormData(e.currentTarget);
          const result = liftSchema.safeParse({
            sets: Number(fields.get("sets")),
            reps: Number(fields.get("reps")),
            weight: Number(fields.get("weight")),
          });
          if (!result.success) {
            setMessage("Use whole sets and reps and a weight with up to three decimal places.");
            return;
          }
          save(result.data);
        }}
      >
        <div className="grid grid-cols-[1fr_1fr_1.4fr] gap-3">
          {(["sets", "reps", "weight"] as const).map((key) => (
            <label key={key} className="text-sm font-semibold">
              {key === "weight" ? "Weight (" + unit + ")" : key === "sets" ? "Sets" : "Reps"}
              <input
                className="mt-2 block w-full rounded-lg bg-white px-3 py-3 text-lg text-slate-900"
                type="number"
                name={key}
                min={key === "weight" ? 0 : 1}
                step={key === "weight" ? 0.001 : 1}
                required
                disabled={submit.isPending}
              />
            </label>
          ))}
        </div>
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <p role="status" className="text-sm">
            {message}
          </p>
          <button
            className="rounded-lg bg-white px-6 py-3 font-bold text-blue-800 hover:bg-blue-50"
            disabled={submit.isPending}
          >
            {submit.isPending ? "Saving…" : "Submit lift"}
          </button>
        </div>
      </form>
      <dialog
        ref={dialog}
        aria-labelledby="confirm-title"
        className="m-auto max-w-sm rounded-2xl p-7 text-slate-900 backdrop:bg-slate-950/50"
        onCancel={() => setConfirmation(undefined)}
      >
        <h3 id="confirm-title" className="text-xl font-bold">
          Are you sure you want to add another entry?
        </h3>
        <p className="my-4 wrap-anywhere">You already logged {exercise.name} today.</p>
        <div className="flex justify-end gap-3">
          <button
            autoFocus
            className="rounded-lg border px-4 py-2"
            onClick={() => {
              dialog.current?.close();
              setConfirmation(undefined);
            }}
          >
            Cancel
          </button>
          <button
            className="rounded-lg bg-blue-700 px-4 py-2 text-white"
            onClick={() => {
              if (!dialog.current?.open || !confirmation) return;
              dialog.current.close();
              save(confirmation);
              setConfirmation(undefined);
            }}
          >
            Add entry
          </button>
        </div>
      </dialog>
    </section>
  );
}

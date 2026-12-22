# Lift Tracker

A lifter keeps a history of their performance on each exercise across training routines.

## Language

**Exercise**:
A movement a lifter tracks over time. Its identity and history persist across renames, **Splits** and **Split Days**.

**Split**:
A training routine with one or more **Split Days** that a lifter can save and reuse.
_Avoid_: Workout

**Current Split**:
The **Split** the lifter has selected for training.
_Avoid_: Active routine

**Split Day**:
A group of **Exercises** within a **Split**, such as Push or Pull. A **Split** with no visible days has one unnamed **Split Day**.
_Avoid_: Calendar date, workout session

**Exercise Placement**:
One occurrence of an **Exercise** on a **Split Day**, with its own position and **Draft**. The same **Exercise** can have several placements on the same day.

**Logged today**:
An indication that the lifter used **Log** on this **Exercise Placement** today, even if the resulting **Lift Entry** later changed or was deleted.

**Draft**:
The editable sets, reps per set, and weight retained for one **Exercise Placement** between workouts.
_Avoid_: Pending lift

**Log**:
The lifter's deliberate action to record one performance as a **Lift Entry**.
_Avoid_: Submit

**Exercise Tag**:
A reusable label assigned to an **Exercise**, such as `push` or `chest`.

**Lift Entry Tag**:
A label for the circumstances of one **Lift Entry**, such as `still sore` or `tired`. It is independent of the **Exercise Tags** on the **Exercise**.

**Lift Entry**:
A summary of performance on one **Exercise**, expressed as a number of sets, reps per set, and weight on a single **Performance Date**. Each **Lift Entry** represents one point in the exercise's history.
_Avoid_: Data point, triplet, workout

**Lift Entry Note**:
Optional free text describing one performance on an existing **Lift Entry**.

**Performance Date**:
The date the lifter performed the work recorded in a **Lift Entry**. Multiple **Lift Entries** for the same **Exercise** can share a **Performance Date**.
_Avoid_: Submission date, modification date

**Weight Unit**:
The single setting that controls weight input and display throughout the app.

**Archive**:
The lifter's collection of **Lift Entries** across all **Exercises**.

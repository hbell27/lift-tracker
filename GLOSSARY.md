# Lift Tracker

A lifter keeps a history of their performance on each exercise across training routines.

## Language

**Exercise**:
A movement a lifter tracks over time. The same **Exercise** has one history across all **Splits** and **Split Days**.

**Split**:
A named training routine with one or more **Split Days** that a lifter can save and reuse.
_Avoid_: Workout

**Current Split**:
The **Split** the lifter has selected for training.
_Avoid_: Active routine

**Split Day**:
A group of **Exercises** within a **Split**, such as Push or Pull. A **Split** with no visible days has one unnamed **Split Day**.
_Avoid_: Calendar date, workout session

**Exercise Placement**:
An occurrence of an **Exercise** on a **Split Day**. An **Exercise** can appear once per day and on multiple days in the same **Split**. Each placement has its own position and **Draft**.

**Draft**:
The editable sets, reps per set, and weight for one **Exercise Placement**. Submission retains these values for the next workout.
_Avoid_: Pending lift

**Lift Entry**:
A summary of performance on one **Exercise**, expressed as a number of sets, reps per set, and weight on a single **Performance Date**. Each **Lift Entry** represents one point in the exercise's history.
_Avoid_: Data point, triplet, workout

**Performance Date**:
The date the lifter performed the work recorded in a **Lift Entry**. Multiple **Lift Entries** for the same **Exercise** can share a **Performance Date**.
_Avoid_: Submission date, modification date

**Weight Unit**:
The single setting that controls weight input and display throughout the app. Stored weights use kilograms.

**Archive**:
The lifter's collection of **Lift Entries** across all **Exercises**.

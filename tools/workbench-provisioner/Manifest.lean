import Std

/-! Local fragment eligibility after parsing a well-formed coordinate.
    'none' means no new verified fragment, independent of files left on disk. -/
set_option autoImplicit false
namespace Workbench.Manifest

abbrev Bytes := List UInt8

-- One UTF-8 unit in isolation. The CLI test checks the entire JSON buffer in Node.
def literal : Bytes := [0xef, 0xbf, 0xbd]
def truncated : Bytes := [0xf0, 0x9f, 0x92]
def decodeUnit (b : Bytes) := String.utf8DecodeChar? ⟨b.toArray⟩ 0
def view (b : Bytes) := (b.length, (decodeUnit b).getD '\uFFFD')

theorem collision :
    literal ≠ truncated ∧ decodeUnit literal = some '\uFFFD' ∧
    decodeUnit truncated = none ∧ view literal = view truncated := by
  decide +kernel

-- Hold the expected bytes fixed. Even a length-aware policy cannot separate this pair.
theorem noTextPolicy (policy : Nat × Char → Bool) :
    ¬ (policy (view literal) = true ∧ policy (view truncated) = false) := by
  rw [collision.2.2.2]
  simp

-- Mathematical byte comparison. No assumption about hash injectivity.
def same : Bytes → Bytes → Bool
  | [], [] => true
  | x :: xs, y :: ys => x == y && same xs ys
  | _, _ => false

theorem same_iff (a b : Bytes) : same a b = true ↔ a = b := by
  induction a generalizing b with
  | nil => cases b <;> simp [same]
  | cons x xs ih => cases b <;> simp [same, ih]

structure Pin where
  repo : String
  commit : String
  path : String

-- One stable checkout. A failed read returns none, distinct from a known non-commit.
structure Checkout where
  origin : Option String
  isCommit : String → Option Bool
  blob : String → String → Option Bytes

def issue (g : Checkout) (path : String) (generated : Bytes) (requested : Option Pin) : Option Pin :=
  match requested with
  | none => none
  | some p =>
    if p.path == path && g.origin == some p.repo && g.isCommit p.commit == some true &&
        (g.blob p.commit p.path).any (fun read => same read generated)
    then some p else none

theorem issue_iff (g : Checkout) (path : String) (generated : Bytes)
    (requested : Option Pin) (out : Pin) :
    issue g path generated requested = some out ↔
      requested = some out ∧ out.path = path ∧ g.origin = some out.repo ∧
      g.isCommit out.commit = some true ∧ g.blob out.commit path = some generated := by
  cases requested with
  | none => simp [issue]
  | some p =>
    by_cases hp : p = out
    · subst p
      by_cases h : out.path = path
      · cases e : g.blob out.commit path <;> simp [issue, h, e, same_iff, and_assoc]
      · simp [issue, h]
    · simp [issue, hp]

-- Independent attempts with the same output coordinate cannot certify distinct bytes.
theorem uniquePayload {g : Checkout} {path₁ path₂ : String} {a b : Bytes}
    {req₁ req₂ : Option Pin} {out : Pin}
    (ha : issue g path₁ a req₁ = some out) (hb : issue g path₂ b req₂ = some out) :
    a = b := by
  obtain ⟨_, rfl, _, _, ea⟩ := (issue_iff ..).mp ha
  obtain ⟨_, rfl, _, _, eb⟩ := (issue_iff ..).mp hb
  exact Option.some.inj (ea.symm.trans eb)

-- The witness cannot pass inside any shared byte prefix and suffix.
theorem rejectsSplice (g : Checkout) (p : Pin) (left right : Bytes)
    (read : g.blob p.commit p.path = some (left ++ truncated ++ right)) :
    issue g p.path (left ++ literal ++ right) (some p) = none := by
  simp [issue, read, same_iff, Ne.symm collision.1]

theorem retry (before after : Checkout) (p : Pin) (bytes : Bytes)
    (missing : before.isCommit p.commit = none ∨ before.blob p.commit p.path = none)
    (origin : after.origin = some p.repo) (commit : after.isCommit p.commit = some true)
    (restored : after.blob p.commit p.path = some bytes) :
    issue before p.path bytes (some p) = none ∧ issue after p.path bytes (some p) = some p := by
  constructor
  · rcases missing with h | h <;> simp [issue, h]
  · exact (issue_iff ..).mpr ⟨rfl, rfl, origin, commit, restored⟩

#print axioms collision
#print axioms noTextPolicy
#print axioms same_iff
#print axioms issue_iff
#print axioms uniquePayload
#print axioms rejectsSplice
#print axioms retry

end Workbench.Manifest

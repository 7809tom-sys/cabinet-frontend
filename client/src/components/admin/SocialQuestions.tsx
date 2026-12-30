import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { socialPostsApi, type SocialQuestionRow } from "@/lib/socialPostsProcedures";
import { SOCIAL_QUESTION_MAX } from "@shared/socialPosts";

type Draft = { id?: number; question: string; answer: string; from: string; forUniversity: boolean };
const EMPTY: Draft = { question: "", answer: "", from: "", forUniversity: true };
const onError = (error: { message: string }) => { toast.error(error.message); };

/** Questions people ask. A person approves every answer before it can become a post. */
export function SocialQuestions({ questions, onChanged, onMakePost }: {
  questions: SocialQuestionRow[];
  onChanged: () => void;
  onMakePost: (question: SocialQuestionRow) => void;
}) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const save = socialPostsApi.socialPosts.saveQuestion.useMutation({
    onSuccess: () => { toast.success("Answer saved"); setDraft(null); onChanged(); },
    onError,
  });
  const suggest = socialPostsApi.socialPosts.suggestAnswer.useMutation({
    onSuccess: ({ answer }) => setDraft((current) => (current ? { ...current, answer } : current)),
    onError,
  });
  const remove = socialPostsApi.affiliateResources.adminDelete.useMutation({ onSuccess: onChanged, onError });

  function submit(approve: boolean) {
    if (!draft?.question.trim()) { toast.error("Type the question first."); return; }
    save.mutate({ id: draft.id, question: draft.question.trim(), answer: draft.answer.trim(), from: draft.from.trim() || null, forUniversity: draft.forUniversity, approve });
  }

  return (
    <section className="space-y-4 rounded-lg border border-border p-4" data-testid="social-questions">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-semibold">Questions</h3>
          <p className="text-sm text-muted-foreground">Comments don't come in here by themselves yet. Add the questions people ask you.</p>
        </div>
        {draft ? null : <Button type="button" size="sm" variant="outline" onClick={() => setDraft(EMPTY)}>Add a question</Button>}
      </div>
      {draft ? (
        <div className="space-y-3" data-testid="social-question-form">
          <label className="block space-y-1 text-sm"><span>Question</span>
            <Input value={draft.question} maxLength={SOCIAL_QUESTION_MAX} onChange={(event) => setDraft({ ...draft, question: event.target.value })} placeholder="What is the difference between framed and frameless?" /></label>
          <label className="block space-y-1 text-sm"><span>Who asked, or where (optional)</span>
            <Input value={draft.from} maxLength={120} onChange={(event) => setDraft({ ...draft, from: event.target.value })} placeholder="Facebook comment" /></label>
          <label className="block space-y-1 text-sm"><span>Answer</span>
            <Textarea rows={5} maxLength={5000} disabled={suggest.isPending} value={draft.answer} onChange={(event) => setDraft({ ...draft, answer: event.target.value })} /></label>
          <Button type="button" size="sm" variant="outline" disabled={suggest.isPending || !draft.question.trim()} onClick={() => {
            if (draft.answer.trim() && !window.confirm("Replace the answer you have with a new suggestion?")) return;
            suggest.mutate({ question: draft.question.trim() });
          }}>{suggest.isPending ? "Writing…" : "Suggest an answer with AI"}</Button>
          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={draft.forUniversity} onCheckedChange={(checked) => setDraft({ ...draft, forUniversity: checked === true })} />
            Save for Knowledge University (that page isn't built yet)
          </label>
          <div className="flex flex-wrap gap-2">
            <Button type="button" disabled={save.isPending || suggest.isPending} onClick={() => submit(true)}>I read it, approve</Button>
            <Button type="button" variant="outline" disabled={save.isPending || suggest.isPending} onClick={() => submit(false)}>Save, not approved</Button>
            <Button type="button" variant="ghost" onClick={() => setDraft(null)}>Cancel</Button>
          </div>
        </div>
      ) : null}
      {questions.length === 0 && !draft ? <p className="text-sm text-muted-foreground">No questions yet.</p> : null}
      <ul className="divide-y divide-border">
        {[...questions].sort((a, b) => Number(Boolean(a.approvedAt)) - Number(Boolean(b.approvedAt)) || b.id - a.id).map((question) => (
          <li key={question.id} className="space-y-2 py-3" data-testid={`social-question-${question.id}`}>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-medium">{question.question}</span>
              <Badge variant={question.approvedAt ? "default" : "outline"}>{question.approvedAt ? "Approved" : question.answer ? "Needs approval" : "Needs an answer"}</Badge>
              {question.from ? <span className="text-sm text-muted-foreground">{question.from}</span> : null}
            </div>
            {question.answer ? <p className="whitespace-pre-wrap text-sm">{question.answer}</p> : null}
            <div className="flex flex-wrap gap-2">
              {question.approvedAt ? <Button type="button" size="sm" onClick={() => onMakePost(question)}>Make a post from this</Button> : null}
              <Button type="button" size="sm" variant="outline" onClick={() => setDraft({ id: question.id, question: question.question, answer: question.answer, from: question.from ?? "", forUniversity: question.forUniversity })}>
                {question.answer ? "Read and edit" : "Answer it"}
              </Button>
              <Button type="button" size="sm" variant="ghost" disabled={remove.isPending} onClick={() => {
                if (window.confirm("Delete this question and its answer? This can't be undone.")) remove.mutate({ id: question.id });
              }}>Delete</Button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

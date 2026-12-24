import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check } from "lucide-react";
import { useId, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";

import duckReader from "@/assets/duck-reader.webp.asset.json";
import {
  BOOK_COUNT_LABELS,
  BOOK_COUNTS,
  GENRES,
  SOURCES,
  parseRupees,
  surveyErrors,
  surveySchema,
  type Answer,
  type BookCount,
  type Genre,
  type Source,
  type SurveyField,
} from "@/lib/survey";
import { submitSurvey } from "@/lib/survey.functions";
import { cn } from "@/lib/utils";

import { Reveal } from "./Reveal";
import { SlideToSend } from "./SlideToSend";
import { Thread } from "./Thread";

type Values = {
  booksLast3Months: BookCount | "";
  sources: Source[];
  genres: Genre[];
  wantedTitles: string;
  /** Typed text; turned into whole rupees when checked and sent. */
  fee: string;
  deposit: string;
  wouldPickUp: Answer | "";
  phone: string;
  agreed: boolean;
  trap: string;
};

const EMPTY: Values = {
  booksLast3Months: "",
  sources: [],
  genres: [],
  wantedTitles: "",
  fee: "",
  deposit: "",
  wouldPickUp: "",
  phone: "",
  agreed: false,
  trap: "",
};

const BOOK_COUNT_OPTIONS = Object.fromEntries(
  BOOK_COUNTS.map((count) => [count, BOOK_COUNT_LABELS[count]]),
) as Record<BookCount, string>;

const PICKUP_OPTIONS: Record<Answer, string> = {
  yes: "Yes, that works",
  maybe: "Maybe, depends how near",
  no: "No, I'd rather not",
};

/** The order questions appear in, used to jump to the first one that needs attention. */
const FIELD_ORDER: SurveyField[] = [
  "booksLast3Months",
  "sources",
  "wantedTitles",
  "feeTwoWeeks",
  "depositOk",
  "wouldPickUp",
  "phone",
  "agreed",
];

const toInput = (values: Values) => ({
  booksLast3Months: values.booksLast3Months,
  sources: values.sources,
  genres: values.genres,
  wantedTitles: values.wantedTitles,
  feeTwoWeeks: parseRupees(values.fee),
  depositOk: parseRupees(values.deposit),
  wouldPickUp: values.wouldPickUp,
  phone: values.phone,
  agreed: values.agreed,
  trap: values.trap,
});

/** Which answer boxes feed which checked field, so fixing one clears its message. */
const ERROR_KEY: Partial<Record<keyof Values, SurveyField>> = {
  fee: "feeTwoWeeks",
  deposit: "depositOk",
};

function Question({
  number,
  title,
  hint,
  error,
  field,
  children,
}: {
  number: number;
  title: string;
  hint?: string;
  error?: string | undefined;
  field: string;
  children: ReactNode;
}) {
  return (
    <Reveal>
      <section data-field={field} className="scroll-mt-28">
        <div className="flex items-start gap-4 sm:gap-5">
          <span
            aria-hidden
            className="neu-raised-sm mt-1 grid size-10 shrink-0 place-items-center rounded-full font-display text-base font-semibold sm:size-12 sm:text-lg"
          >
            {number}
          </span>
          <div className="min-w-0">
            <h2 className="text-2xl leading-tight font-semibold text-balance sm:text-[2rem]">
              {title}
            </h2>
            {hint ? <p className="mt-2 text-base text-muted-foreground sm:text-lg">{hint}</p> : null}
          </div>
        </div>
        <div className="mt-6 sm:mt-7 sm:pl-[4.25rem]">
          {children}
          {error ? (
            <p role="alert" className="mt-3 text-base font-medium text-destructive">
              {error}
            </p>
          ) : null}
        </div>
      </section>
    </Reveal>
  );
}

function ChoiceGroup<T extends string>({
  legend,
  name,
  options,
  value,
  onChange,
  columns = 3,
}: {
  legend: string;
  name: string;
  options: Record<T, string>;
  value: T | "";
  onChange: (value: T) => void;
  columns?: 3 | 4;
}) {
  return (
    <fieldset>
      <legend className="sr-only">{legend}</legend>
      <div className={cn("grid gap-4", columns === 4 ? "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5" : "sm:grid-cols-3")}>
        {(Object.keys(options) as T[]).map((key) => {
          const checked = value === key;
          return (
            <label
              key={key}
              className={cn(
                "group relative flex min-h-16 cursor-pointer items-center gap-3 rounded-2xl px-5 py-4 text-left text-[1.0625rem] font-medium transition-all duration-300",
                "has-focus-visible:ring-2 has-focus-visible:ring-ring",
                checked ? "neu-inset" : "neu-raised-sm hover:-translate-y-0.5",
              )}
            >
              <input
                type="radio"
                name={name}
                value={key}
                checked={checked}
                onChange={() => onChange(key)}
                className="sr-only"
              />
              <span
                aria-hidden
                className={cn(
                  "grid size-6 shrink-0 place-items-center rounded-full transition-all duration-300",
                  checked ? "bg-coral text-coral-foreground" : "neu-inset",
                )}
              >
                {checked ? <Check className="pop-in size-4" strokeWidth={3} /> : null}
              </span>
              <span>{options[key]}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

function Field({
  label,
  optional,
  error,
  children,
}: {
  label: string;
  optional?: boolean;
  error?: string | undefined;
  children: (props: { id: string; "aria-invalid": boolean; "aria-describedby"?: string }) => ReactNode;
}) {
  const id = useId();
  const errorId = `${id}-error`;
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-base font-medium">
        {label}
        {optional ? <span className="ml-1.5 font-normal text-muted-foreground">(optional)</span> : null}
      </label>
      {children({
        id,
        "aria-invalid": Boolean(error),
        ...(error ? { "aria-describedby": errorId } : {}),
      })}
      {error ? (
        <p id={errorId} role="alert" className="mt-2 text-base font-medium text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function ChipGroup<T extends string>({
  legend,
  options,
  selected,
  onToggle,
}: {
  legend: string;
  options: readonly T[];
  selected: readonly T[];
  onToggle: (value: T) => void;
}) {
  return (
    <fieldset>
      <legend className="sr-only">{legend}</legend>
      <div className="flex flex-wrap gap-3">
        {options.map((option) => {
          const checked = selected.includes(option);
          return (
            <label
              key={option}
              className={cn(
                "cursor-pointer rounded-full px-5 py-3 text-base font-medium transition-all duration-300",
                "has-focus-visible:ring-2 has-focus-visible:ring-ring",
                checked
                  ? "bg-foreground text-background shadow-(--shadow-raised-sm)"
                  : "neu-raised-sm hover:-translate-y-0.5",
              )}
            >
              <input
                type="checkbox"
                checked={checked}
                onChange={() => onToggle(option)}
                className="sr-only"
              />
              {option}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

function toggled<T>(list: readonly T[], item: T): T[] {
  return list.includes(item) ? list.filter((entry) => entry !== item) : [...list, item];
}

export function SurveyForm() {
  const [values, setValues] = useState<Values>(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<SurveyField, string>>>({});
  const [sent, setSent] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const doneRef = useRef<HTMLDivElement>(null);

  const send = useServerFn(submitSurvey);
  const mutation = useMutation({
    mutationFn: send,
    onSuccess: (result) => {
      if (!result.ok) {
        toast.error("We couldn't save your answers. Please try again in a moment.");
        return;
      }
      setSent(true);
      requestAnimationFrame(() => {
        doneRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
        doneRef.current?.focus({ preventScroll: true });
      });
    },
    onError: () => {
      toast.error("We couldn't save your answers. Please check your connection and try again.");
    },
  });

  const set = <K extends keyof Values>(key: K, value: Values[K]) => {
    setValues((current) => ({ ...current, [key]: value }));
    const errorKey = ERROR_KEY[key] ?? (key as SurveyField);
    setErrors((current) => {
      if (!(errorKey in current)) return current;
      const next = { ...current };
      delete next[errorKey];
      return next;
    });
  };

  const submit = () => {
    if (mutation.isPending || sent) return;
    const input = toInput(values);
    const found = surveyErrors(input);
    setErrors(found);
    const first = FIELD_ORDER.find((field) => field in found);
    if (first) {
      toast.error("A few answers are still missing.");
      formRef.current
        ?.querySelector(`[data-field="${first}"]`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    const parsed = surveySchema.safeParse(input);
    if (!parsed.success) return;
    mutation.mutate({ data: parsed.data });
  };

  if (sent) {
    return (
      <div
        ref={doneRef}
        tabIndex={-1}
        className="neu-raised pop-in mx-auto max-w-2xl rounded-[2rem] px-6 py-12 text-center outline-hidden sm:px-12 sm:py-16"
      >
        <img
          src={duckReader.url}
          alt=""
          width={640}
          height={640}
          loading="lazy"
          className="floaty mx-auto w-36 drop-shadow-(--shadow-float) sm:w-44"
        />
        <h2 className="mt-6 text-3xl font-semibold text-balance sm:text-5xl">Thank you.</h2>
        <p className="mx-auto mt-4 max-w-md text-lg text-muted-foreground">
          Your answers are in. They'll help shape how Shelfmates brings book lenders and borrowers
          together.
        </p>
      </div>
    );
  }

  const status = mutation.isPending ? "sending" : "idle";

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
      className="relative md:pl-24"
    >
      <Thread />

      <div className="space-y-20 sm:space-y-28">
        <Question
          number={1}
          field="booksLast3Months"
          title="How many books did you read in the last 3 months?"
          error={errors.booksLast3Months}
        >
          <ChoiceGroup
            legend="How many books did you read in the last 3 months?"
            name="booksLast3Months"
            options={BOOK_COUNT_OPTIONS}
            value={values.booksLast3Months}
            onChange={(value) => set("booksLast3Months", value)}
            columns={4}
          />
        </Question>

        <Question
          number={2}
          field="sources"
          title="Where do you get them now?"
          hint="Pick all that apply."
          error={errors.sources}
        >
          <ChipGroup
            legend="Where do you get your books now?"
            options={SOURCES}
            selected={values.sources}
            onToggle={(source) => set("sources", toggled(values.sources, source))}
          />
        </Question>

        <Question
          number={3}
          field="wantedTitles"
          title="Which genres or titles do you want?"
          hint="Tap the genres you like, and name any books you're hoping to find."
        >
          <ChipGroup
            legend="Genres you want"
            options={GENRES}
            selected={values.genres}
            onToggle={(genre) => set("genres", toggled(values.genres, genre))}
          />
          <div className="mt-6">
            <Field label="Titles or authors" optional error={errors.wantedTitles}>
              {(props) => (
                <textarea
                  {...props}
                  className="field min-h-24 resize-y"
                  value={values.wantedTitles}
                  maxLength={500}
                  onChange={(event) => set("wantedTitles", event.target.value)}
                />
              )}
            </Field>
          </div>
        </Question>

        <Question
          number={4}
          field="feeTwoWeeks"
          title="What would you pay for 2 weeks, and what deposit is OK?"
          hint="For borrowing one book. Type 0 if you wouldn't pay."
        >
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="For 2 weeks (₹)" error={errors.feeTwoWeeks}>
              {(props) => (
                <input
                  {...props}
                  className="field"
                  inputMode="numeric"
                  value={values.fee}
                  maxLength={8}
                  onChange={(event) => set("fee", event.target.value)}
                />
              )}
            </Field>
            <div data-field="depositOk">
              <Field label="Deposit that's OK (₹)" error={errors.depositOk}>
                {(props) => (
                  <input
                    {...props}
                    className="field"
                    inputMode="numeric"
                    value={values.deposit}
                    maxLength={8}
                    onChange={(event) => set("deposit", event.target.value)}
                  />
                )}
              </Field>
            </div>
          </div>
        </Question>

        <Question
          number={5}
          field="wouldPickUp"
          title="Would you pick up from a spot near your home?"
          error={errors.wouldPickUp}
        >
          <ChoiceGroup
            legend="Would you pick up from a spot near your home?"
            name="wouldPickUp"
            options={PICKUP_OPTIONS}
            value={values.wouldPickUp}
            onChange={(value) => set("wouldPickUp", value)}
          />
        </Question>

        <Question number={6} field="phone" title="Want to try it? Leave your number.">
          <div className="max-w-md">
            <Field label="Phone number" optional error={errors.phone}>
              {(props) => (
                <input
                  {...props}
                  type="tel"
                  className="field"
                  value={values.phone}
                  maxLength={20}
                  autoComplete="tel"
                  onChange={(event) => set("phone", event.target.value)}
                />
              )}
            </Field>
          </div>

          {/* Left empty by people; filled in by bots */}
          <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
            <label>
              Website
              <input
                tabIndex={-1}
                autoComplete="off"
                value={values.trap}
                onChange={(event) => set("trap", event.target.value)}
              />
            </label>
          </div>

          <div data-field="agreed" className="mt-8 scroll-mt-28">
            <label className="flex cursor-pointer items-start gap-4 text-[1.0625rem] leading-relaxed">
              <input
                type="checkbox"
                checked={values.agreed}
                aria-invalid={Boolean(errors.agreed)}
                onChange={(event) => set("agreed", event.target.checked)}
                className="peer sr-only"
              />
              <span
                aria-hidden
                className={cn(
                  "mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg transition-all duration-300 peer-focus-visible:ring-2 peer-focus-visible:ring-ring",
                  values.agreed ? "bg-coral text-coral-foreground" : "neu-inset",
                )}
              >
                {values.agreed ? <Check className="pop-in size-5" strokeWidth={3} /> : null}
              </span>
              <span>
                I'm happy for Shelfmates to use my answers to plan the community. Terms and
                conditions apply.
              </span>
            </label>
            {errors.agreed ? (
              <p role="alert" className="mt-3 text-base font-medium text-destructive">
                {errors.agreed}
              </p>
            ) : null}
          </div>
        </Question>

        <Reveal>
          <div className="flex flex-col items-center gap-4 pt-4 md:-ml-24">
            <SlideToSend status={status} onSend={submit} label="Slide to send" />
            <p className="text-base text-muted-foreground">
              Or press Enter on the arrow to send your answers.
            </p>
          </div>
        </Reveal>
      </div>
    </form>
  );
}

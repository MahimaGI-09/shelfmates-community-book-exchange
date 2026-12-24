import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, LoaderCircle, MapPin } from "lucide-react";
import { useId, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";

import duckReader from "@/assets/duck-reader.webp.asset.json";
import {
  ANSWERS,
  GENRES,
  READING_LABELS,
  READING_PACES,
  roughCoordinate,
  surveyErrors,
  surveySchema,
  type Answer,
  type Genre,
  type ReadingPace,
  type SurveyField,
} from "@/lib/survey";
import { submitSurvey } from "@/lib/survey.functions";
import { cn } from "@/lib/utils";

import { Reveal } from "./Reveal";
import { SlideToSend } from "./SlideToSend";
import { Thread } from "./Thread";

type Values = {
  name: string;
  email: string;
  city: string;
  area: string;
  latitude: number | null;
  longitude: number | null;
  wouldLend: Answer | "";
  wouldBorrow: Answer | "";
  wantsCommunity: Answer | "";
  booksPerMonth: ReadingPace | "";
  genres: Genre[];
  concerns: string;
  agreed: boolean;
  trap: string;
};

const EMPTY: Values = {
  name: "",
  email: "",
  city: "",
  area: "",
  latitude: null,
  longitude: null,
  wouldLend: "",
  wouldBorrow: "",
  wantsCommunity: "",
  booksPerMonth: "",
  genres: [],
  concerns: "",
  agreed: false,
  trap: "",
};

const LEND_OPTIONS: Record<Answer, string> = {
  yes: "Yes, happily",
  maybe: "Maybe, with a few rules",
  no: "No, I'd rather not",
};
const BORROW_OPTIONS: Record<Answer, string> = {
  yes: "Yes, I'd love to",
  maybe: "Maybe, depends on the book",
  no: "No, I prefer my own copies",
};
const COMMUNITY_OPTIONS: Record<Answer, string> = {
  yes: "Yes, count me in",
  maybe: "Maybe, tell me more",
  no: "No, I read solo",
};

/** The order questions appear in, used to jump to the first one that needs attention. */
const FIELD_ORDER: SurveyField[] = [
  "wouldLend",
  "wouldBorrow",
  "wantsCommunity",
  "booksPerMonth",
  "city",
  "area",
  "concerns",
  "name",
  "email",
  "agreed",
];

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
      <div className={cn("grid gap-4", columns === 4 ? "sm:grid-cols-2 lg:grid-cols-4" : "sm:grid-cols-3")}>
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

export function SurveyForm() {
  const [values, setValues] = useState<Values>(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<SurveyField, string>>>({});
  const [locating, setLocating] = useState(false);
  const [sentName, setSentName] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const doneRef = useRef<HTMLDivElement>(null);
  const pendingName = useRef("");

  const send = useServerFn(submitSurvey);
  const mutation = useMutation({
    mutationFn: send,
    onSuccess: (result) => {
      if (!result.ok) {
        toast.error("We couldn't save your answers. Please try again in a moment.");
        return;
      }
      setSentName(pendingName.current);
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
    setErrors((current) => {
      if (!(key in current)) return current;
      const next = { ...current };
      delete next[key as SurveyField];
      return next;
    });
  };

  const toggleGenre = (genre: Genre) => {
    set(
      "genres",
      values.genres.includes(genre)
        ? values.genres.filter((item) => item !== genre)
        : [...values.genres, genre],
    );
  };

  const shareLocation = () => {
    if (!("geolocation" in navigator)) {
      toast.error("Your browser can't share a location. Typing your city works just as well.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false);
        setValues((current) => ({
          ...current,
          latitude: roughCoordinate(position.coords.latitude),
          longitude: roughCoordinate(position.coords.longitude),
        }));
      },
      () => {
        setLocating(false);
        toast.error("We couldn't read your location. Typing your city works just as well.");
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 },
    );
  };

  const submit = () => {
    if (mutation.isPending || sentName !== null) return;
    const found = surveyErrors(values);
    setErrors(found);
    const first = FIELD_ORDER.find((field) => field in found);
    if (first) {
      toast.error("A few answers are still missing.");
      formRef.current
        ?.querySelector(`[data-field="${first}"]`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    const parsed = surveySchema.safeParse(values);
    if (!parsed.success) return;
    pendingName.current = parsed.data.name;
    mutation.mutate({ data: parsed.data });
  };

  if (sentName !== null) {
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
        <h2 className="mt-6 text-3xl font-semibold text-balance sm:text-5xl">
          Thank you, {sentName}.
        </h2>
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
          field="wouldLend"
          title="If you could lend your books to readers near you, would you?"
          hint="The books on your shelf that you've already finished."
          error={errors.wouldLend}
        >
          <ChoiceGroup
            legend="Would you lend your books to others?"
            name="wouldLend"
            options={LEND_OPTIONS}
            value={values.wouldLend}
            onChange={(value) => set("wouldLend", value)}
          />
        </Question>

        <Question
          number={2}
          field="wouldBorrow"
          title="And would you borrow books from other readers?"
          hint="Read a book without buying it, then pass it back."
          error={errors.wouldBorrow}
        >
          <ChoiceGroup
            legend="Would you borrow books from others?"
            name="wouldBorrow"
            options={BORROW_OPTIONS}
            value={values.wouldBorrow}
            onChange={(value) => set("wouldBorrow", value)}
          />
        </Question>

        <Question
          number={3}
          field="wantsCommunity"
          title="Would you like to be part of a community of book readers?"
          hint="People near you who swap books and talk about them."
          error={errors.wantsCommunity}
        >
          <ChoiceGroup
            legend="Would you join a community of book readers?"
            name="wantsCommunity"
            options={COMMUNITY_OPTIONS}
            value={values.wantsCommunity}
            onChange={(value) => set("wantsCommunity", value)}
          />
        </Question>

        <Question
          number={4}
          field="booksPerMonth"
          title="How many books do you read in a month?"
          error={errors.booksPerMonth}
        >
          <ChoiceGroup
            legend="How many books do you read in a month?"
            name="booksPerMonth"
            options={Object.fromEntries(
              READING_PACES.map((pace) => [pace, READING_LABELS[pace]]),
            ) as Record<ReadingPace, string>}
            value={values.booksPerMonth}
            onChange={(value) => set("booksPerMonth", value)}
            columns={4}
          />
        </Question>

        <Question
          number={5}
          field="genres"
          title="What do you like to read?"
          hint="Pick as many as you like."
        >
          <fieldset>
            <legend className="sr-only">Favourite kinds of books</legend>
            <div className="flex flex-wrap gap-3">
              {GENRES.map((genre) => {
                const checked = values.genres.includes(genre);
                return (
                  <label
                    key={genre}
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
                      onChange={() => toggleGenre(genre)}
                      className="sr-only"
                    />
                    {genre}
                  </label>
                );
              })}
            </div>
          </fieldset>
        </Question>

        <Question
          number={6}
          field="city"
          title="Where do you live?"
          hint="Based on your location, we'll find book lenders near you."
        >
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="City or town" error={errors.city}>
              {(props) => (
                <input
                  {...props}
                  className="field"
                  value={values.city}
                  maxLength={100}
                  autoComplete="address-level2"
                  placeholder="Pune"
                  onChange={(event) => set("city", event.target.value)}
                />
              )}
            </Field>
            <Field label="Area or PIN code" optional error={errors.area}>
              {(props) => (
                <input
                  {...props}
                  className="field"
                  value={values.area}
                  maxLength={100}
                  placeholder="Kothrud, 411038"
                  onChange={(event) => set("area", event.target.value)}
                />
              )}
            </Field>
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
            <button
              type="button"
              onClick={shareLocation}
              disabled={locating}
              className={cn(
                "inline-flex cursor-pointer items-center gap-2 rounded-full px-5 py-3 text-base font-medium outline-hidden transition-all duration-300 focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-wait",
                values.latitude !== null ? "neu-inset" : "neu-raised-sm hover:-translate-y-0.5",
              )}
            >
              {locating ? (
                <LoaderCircle className="size-5 animate-spin" />
              ) : values.latitude !== null ? (
                <Check className="size-5 text-accent" strokeWidth={3} />
              ) : (
                <MapPin className="size-5" />
              )}
              {values.latitude !== null ? "Location added" : "Use my current location"}
            </button>
            <p className="text-base text-muted-foreground">
              Optional. We only keep the rough area, never your exact spot.
            </p>
          </div>
        </Question>

        <Question
          number={7}
          field="concerns"
          title="Anything that would make you think twice?"
          hint="Damaged books, late returns, meeting strangers — or an idea you'd love to see."
        >
          <Field label="Your thoughts" optional error={errors.concerns}>
            {(props) => (
              <textarea
                {...props}
                className="field min-h-36 resize-y"
                value={values.concerns}
                maxLength={1000}
                onChange={(event) => set("concerns", event.target.value)}
              />
            )}
          </Field>
        </Question>

        <Question number={8} field="name" title="Lastly, who's answering?">
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Your name" error={errors.name}>
              {(props) => (
                <input
                  {...props}
                  className="field"
                  value={values.name}
                  maxLength={100}
                  autoComplete="name"
                  onChange={(event) => set("name", event.target.value)}
                />
              )}
            </Field>
            <div data-field="email">
              <Field label="Email" optional error={errors.email}>
                {(props) => (
                  <input
                    {...props}
                    type="email"
                    className="field"
                    value={values.email}
                    maxLength={255}
                    autoComplete="email"
                    placeholder="you@example.com"
                    onChange={(event) => set("email", event.target.value)}
                  />
                )}
              </Field>
            </div>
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

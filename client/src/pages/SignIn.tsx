import { useCallback, useEffect, useRef, useState } from "react";
import { TRPCClientError } from "@trpc/client";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { supabase } from "@/lib/supabase";
import { isNewGoogleAccount, trackEvent, trackEventOnce } from "@/lib/analyticsEvents";
import { isSafeSiteReturnPath } from "@/const";
import { clearTabSessionHints } from "@/lib/tabSession";
import { decideSignInNavigation, loadSignInRedirectHistory, saveSignInRedirectHistory } from "@/lib/signInRedirect";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import AffiliateAgreementPanel from "@/components/affiliate/AffiliateAgreementPanel";
import { useMembershipProgramProcedures } from "@/lib/membershipProgramProcedures";
import {
  AFFILIATE_AGREEMENT_VERSION,
  affiliateAgreementDisplayVersion,
  affiliateAgreementVersionLabel,
} from "@shared/affiliateAgreement";
import {
  SIGNUP_EMAIL_COOLDOWN_SECONDS,
  signupFieldErrors,
  signupHasFieldErrors,
  signupRateLimitMessage,
  signupRateLimitSeconds,
  type SignupFieldErrors,
} from "@/lib/affiliateSignup";
import { useLanguage } from "@/contexts/LanguageContext";
import { useSeo } from "@/hooks/useSeo";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Spinner } from "@/components/ui/spinner";
import { Eye, EyeOff } from "lucide-react";
import { signupStoreScope } from "@/lib/affiliateSiteScope";
import { useReferral } from "@/hooks/useReferral";
import { isPortalChoice, storeSignInSlug, type PortalChoice } from "@/lib/portalSignIn";
import { PortalSignInChooser } from "@/components/auth/PortalSignInChooser";
import { TestAccountLogin } from "@/components/auth/TestAccountLogin";
import { ACCOUNT_ALREADY_EXISTS_MESSAGE, isRepeatedSignup, PROFILE_UNAVAILABLE_MESSAGE } from "@/lib/accountAuth";
import { signInStayHref } from "@/lib/storeCornerMenu";

// signInWithOAuth does not report a failure when the person backs out, cancels,
// or the browser restores this page from bfcache. Release the spinner if this
// document is still here.
const GOOGLE_OAUTH_PENDING_TIMEOUT_MS = 15_000;

function AffiliateSignupAgreement({
  accepted,
  onAccepted,
  onVersion,
  error,
}: {
  accepted: boolean;
  onAccepted: (value: boolean) => void;
  onVersion: (version: string) => void;
  error?: string;
}) {
  const api = useMembershipProgramProcedures();
  const published = api.legalPages.published.useQuery({ slug: "affiliate-agreement" }, { retry: false });
  const publishedVersion = published.data?.versionLabel?.trim() || "";
  // Never present a draft stored in the legal-page slot as the agreement a new
  // affiliate is accepting. The current built-in agreement is the fallback.
  const publishedIsUsable = publishedVersion.length > 0 && !/draft/i.test(publishedVersion);
  const version = publishedIsUsable ? publishedVersion : affiliateAgreementVersionLabel(AFFILIATE_AGREEMENT_VERSION);
  const body = publishedIsUsable && published.data?.render === "text" ? published.data.bodyText : null;
  useEffect(() => {
    onVersion(version);
  }, [onVersion, version]);
  const errorId = "signup-agreement-error";
  return (
    <div className="space-y-3">
      <AffiliateAgreementPanel version={version} body={body} />
      <div className="flex items-start gap-3 text-sm">
        <Checkbox
          id="signup-agreement"
          checked={accepted}
          onCheckedChange={(value) => onAccepted(value === true)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
        />
        <Label htmlFor="signup-agreement">I have read and agree to the Affiliate Agreement ({affiliateAgreementDisplayVersion(version)}).</Label>
      </div>
      {error ? <p id={errorId} role="alert" className="text-sm text-destructive">{error}</p> : null}
    </div>
  );
}

function errMessage(error: unknown, fallback: string): string {
  if (error instanceof TRPCClientError) return error.message || fallback;
  if (error instanceof Error) return error.message || fallback;
  return fallback;
}

/** Brand glyphs for the social sign-in buttons (inline SVG, no extra deps). */
function GoogleGlyph() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
      <path fill="#4285F4" d="M23.52 12.27c0-.82-.07-1.6-.21-2.36H12v4.47h6.46a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.58-5.17 3.58-8.73z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.96-1.08 7.94-2.91l-3.88-3c-1.08.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.95H1.29v3.09A12 12 0 0 0 12 24z" />
      <path fill="#FBBC05" d="M5.29 14.29A7.2 7.2 0 0 1 4.91 12c0-.8.14-1.57.38-2.29V6.62H1.29A12 12 0 0 0 0 12c0 1.94.46 3.77 1.29 5.38l4-3.09z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.43-3.43C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.62l4 3.09C6.23 6.86 8.88 4.75 12 4.75z" />
    </svg>
  );
}

export default function SignIn({ portal: portalProp }: { portal?: PortalChoice } = {}) {
  useReferral();
  const utils = trpc.useUtils();
  const portal: PortalChoice | null = portalProp
    ?? (typeof window !== "undefined" && isPortalChoice(new URLSearchParams(window.location.search).get("portal"))
      ? new URLSearchParams(window.location.search).get("portal") as PortalChoice
      : null);
  const { t, lang } = useLanguage();
  useSeo({ title: t("seo_signin_t"), description: t("seo_signin_d"), lang });

  // Login state
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showLoginPw, setShowLoginPw] = useState(false);
  const [showResetRequest, setShowResetRequest] = useState(false);
  const [resetEmail, setResetEmail] = useState("");

  // Signup state
  const [name, setName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [signupEmail, setSignupEmail] = useState("");
  const [signupPassword, setSignupPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showSignupPw, setShowSignupPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [agreementAccepted, setAgreementAccepted] = useState(false);
  const [agreementVersion, setAgreementVersion] = useState(() => affiliateAgreementVersionLabel(AFFILIATE_AGREEMENT_VERSION));
  const [fieldErrors, setFieldErrors] = useState<SignupFieldErrors>({});
  const [confirmEmail, setConfirmEmail] = useState<string | null>(null);
  const [rateLimited, setRateLimited] = useState(false);
  const [cooldownUntil, setCooldownUntil] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const rememberAgreementVersion = useCallback((version: string) => {
    setAgreementVersion(version);
  }, []);

  const [pending, setPending] = useState<"login" | "signup" | "reset" | "google" | null>(null);
  const [redirectStopped, setRedirectStopped] = useState(false);
  const [profileUnavailable, setProfileUnavailable] = useState(false);
  const [existingAccount, setExistingAccount] = useState(false);
  const [tab, setTab] = useState<"login" | "signup">(() =>
    typeof window !== "undefined" && new URLSearchParams(window.location.search).get("tab") === "signup" ? "signup" : "login",
  );
  const storeSlug = typeof window !== "undefined" ? storeSignInSlug(window.location.pathname) : null;
  const storeRecord = trpc.affiliates.bySlug.useQuery(
    { slug: storeSlug ?? "" },
    { enabled: Boolean(storeSlug), retry: false },
  );
  const finishing = useRef(false);
  const googleRedirectStarted = useRef(false);
  const googleLeftPage = useRef(false);
  const googlePendingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const releaseGooglePending = useCallback(() => {
    googleRedirectStarted.current = false;
    googleLeftPage.current = false;
    if (googlePendingTimer.current !== null) {
      clearTimeout(googlePendingTimer.current);
      googlePendingTimer.current = null;
    }
    // Only a Google attempt is abandoned here. Email sign-in, signup, and
    // reset keep their own pending state.
    setPending((current) => (current === "google" ? null : current));
  }, []);

  const requestedReturn = () => {
    const value = new URLSearchParams(window.location.search).get("returnTo");
    if (isSafeSiteReturnPath(value)) return value;
    const slug = storeSignInSlug(window.location.pathname);
    if (portal === "contractor") return slug ? `/contractor?store=${encodeURIComponent(slug)}` : "/contractor";
    if (portal === "customer") return slug ? `/store/${encodeURIComponent(slug)}/account` : "/customer";
    if (portal === "affiliate") {
      const storeId = storeRecord.data?.id;
      return storeId ? `/affiliate?viewAs=${encodeURIComponent(String(storeId))}` : "/affiliate";
    }
    return null;
  };

  const afterAuth = async (mode: "automatic" | "submit") => {
    if (finishing.current) return;
    finishing.current = true;
    try {
      // The server links or creates the users row on this first authenticated
      // request, then picks a safe destination (affiliate owners go to their
      // Affiliate Administration). A full navigation remounts the header.
      await utils.auth.me.invalidate();
      const me = await utils.auth.me.fetch();
      if (!me) {
        setProfileUnavailable(true);
        toast.error(PROFILE_UNAVAILABLE_MESSAGE);
        return;
      }
      setProfileUnavailable(false);
      clearTabSessionHints();
      const { destination: serverDestination } = await utils.auth.signInDestination.fetch({ returnPath: requestedReturn(), portal });
      const now = Date.now();
      const decision = decideSignInNavigation({
        role: me.role,
        requestedReturn: requestedReturn(),
        serverDestination,
        automatic: mode === "automatic",
        history: loadSignInRedirectHistory(window.sessionStorage, now),
        now,
      });
      try {
        saveSignInRedirectHistory(window.sessionStorage, decision.history);
      } catch {
        // Private browsing can reject sessionStorage. The in-memory decision
        // still stops this hop; the next page load just won't remember it.
      }
      if (!decision.destination) {
        setRedirectStopped(true);
        toast.error("You're already signed in. We stopped a redirect back to the same page.");
        return;
      }
      toast.success("Signed in successfully.");
      window.location.assign(decision.destination);
    } catch (e) {
      toast.error(errMessage(e, "Your sign-in could not be confirmed. Please try again."));
    } finally {
      finishing.current = false;
    }
  };

  // Returning from Google (or an email-confirmation link) lands here with a
  // Supabase session already established from the URL.
  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      if (!data.session) return;
      if (isNewGoogleAccount(data.session.user)) {
        trackEventOnce(data.session.user.id, "sign_up", { method: "google" });
      }
      void afterAuth("automatic");
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onPageShow = (event: Event) => {
      // Chrome restores the clicked page from bfcache with React state intact,
      // including pending === "google". `persisted` is that restore.
      if ("persisted" in event && (event as PageTransitionEvent).persisted) {
        releaseGooglePending();
      }
    };
    const onVisibilityChange = () => {
      if (!googleRedirectStarted.current) return;
      if (document.visibilityState === "hidden") {
        googleLeftPage.current = true;
        return;
      }
      // Visible again after the OAuth redirect hid this page: the person came
      // back without a completed navigation (Back, cancel, or a closed tab).
      if (document.visibilityState === "visible" && googleLeftPage.current) {
        releaseGooglePending();
      }
    };
    window.addEventListener("pageshow", onPageShow);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.removeEventListener("pageshow", onPageShow);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      if (googlePendingTimer.current !== null) {
        clearTimeout(googlePendingTimer.current);
        googlePendingTimer.current = null;
      }
    };
  }, [releaseGooglePending]);

  useEffect(() => {
    if (cooldownUntil == null) return;
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, [cooldownUntil]);
  const cooldownSeconds = cooldownUntil == null ? 0 : Math.max(0, Math.ceil((cooldownUntil - now) / 1000));

  // Supabase emails and OAuth come back to this same page (and same origin,
  // so affiliate subdomains keep their own session), preserving returnTo.
  const authRedirectUrl = () => {
    const url = new URL(window.location.pathname || "/signin", window.location.origin);
    const current = new URLSearchParams(window.location.search);
    const returnTo = requestedReturn();
    if (returnTo) url.searchParams.set("returnTo", returnTo);
    if (portal) url.searchParams.set("portal", portal);
    const ref = current.get("ref");
    if (ref) url.searchParams.set("ref", ref);
    return url.toString();
  };

  const handleGoogle = async () => {
    setPending("google");
    googleRedirectStarted.current = true;
    googleLeftPage.current = false;
    if (googlePendingTimer.current !== null) clearTimeout(googlePendingTimer.current);
    googlePendingTimer.current = setTimeout(() => {
      releaseGooglePending();
    }, GOOGLE_OAUTH_PENDING_TIMEOUT_MS);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: authRedirectUrl() },
    });
    if (error) {
      releaseGooglePending();
      toast.error(errMessage(error, "Unable to start Google sign-in."));
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginEmail || !loginPassword) {
      toast.error("Enter your email and password.");
      return;
    }
    setPending("login");
    const { error } = await supabase.auth.signInWithPassword({
      email: loginEmail.trim(),
      password: loginPassword,
    });
    if (error) {
      setPending(null);
      toast.error(errMessage(error, "Unable to sign in."));
      return;
    }
    await afterAuth("submit");
    setPending(null);
  };

  const beginEmailCooldown = (seconds: number) => {
    setCooldownUntil(Date.now() + seconds * 1000);
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    const affiliate = portal === "affiliate";
    const errors = signupFieldErrors({
      requireName: affiliate,
      requireAgreement: affiliate,
      name,
      email: signupEmail,
      password: signupPassword,
      confirmPassword,
      agreementAccepted,
    });
    setFieldErrors(errors);
    if (signupHasFieldErrors(errors)) return;
    if (confirmEmail || cooldownSeconds > 0) return;
    setPending("signup");
    setRateLimited(false);
    const { data, error } = await supabase.auth.signUp({
      email: signupEmail.trim(),
      password: signupPassword,
      options: {
        emailRedirectTo: authRedirectUrl(),
        // Read by the server when it creates the users row. Agreement fields
        // travel in the same metadata. Persisting them is a cabinet-backend change.
        data: {
          name: name.trim() || undefined,
          companyName: companyName.trim() || undefined,
          storeScope: signupStoreScope(),
          ...(affiliate ? {
            // server creates the affiliate's own store on first sign-in
            signupAffiliate: true,
            agreementVersion,
            agreementAcceptedAt: new Date().toISOString(),
          } : {}),
        },
      },
    });
    if (error) {
      setPending(null);
      const wait = signupRateLimitSeconds(error);
      if (wait != null) {
        setRateLimited(true);
        beginEmailCooldown(wait);
        return;
      }
      toast.error(errMessage(error, "Unable to create account."));
      return;
    }
    if (isRepeatedSignup(data.user)) {
      setPending(null);
      setExistingAccount(true);
      setResetEmail(signupEmail.trim());
      return;
    }
    trackEvent("sign_up", { method: "email" });
    if (affiliate) trackEvent("affiliate_signup", { method: "email" });
    if (!data.session) {
      // Email confirmation is on: the account becomes usable from the link.
      setPending(null);
      setConfirmEmail(signupEmail.trim());
      beginEmailCooldown(SIGNUP_EMAIL_COOLDOWN_SECONDS);
      return;
    }
    await afterAuth("submit");
    setPending(null);
  };

  const resendConfirmation = async () => {
    if (!confirmEmail || pending !== null || cooldownSeconds > 0) return;
    setPending("signup");
    const { error } = await supabase.auth.resend({
      type: "signup",
      email: confirmEmail,
      options: { emailRedirectTo: authRedirectUrl() },
    });
    setPending(null);
    if (error) {
      const wait = signupRateLimitSeconds(error);
      if (wait != null) {
        setRateLimited(true);
        beginEmailCooldown(wait);
        return;
      }
      toast.error(errMessage(error, "Unable to resend the confirmation email."));
      return;
    }
    setRateLimited(false);
    beginEmailCooldown(SIGNUP_EMAIL_COOLDOWN_SECONDS);
  };

  const handleResetRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    const email = resetEmail.trim() || loginEmail.trim();
    if (!email) {
      toast.error("Enter the account email first.");
      return;
    }
    setPending("reset");
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: new URL("/reset-password", window.location.origin).toString(),
    });
    setPending(null);
    if (error) {
      toast.error(errMessage(error, "Unable to request a password reset."));
      return;
    }
    toast.success("If that email is registered, a reset link is on its way.");
  };

  const onStoreSignIn = typeof window !== "undefined" && /\/store\/[^/]+\/signin\/?$/.test(window.location.pathname);
  const showChooser = onStoreSignIn || portal != null || (typeof window !== "undefined" && new URLSearchParams(window.location.search).has("ref"));
  const title = portal === "contractor" ? "Contractor sign in" : portal === "customer" ? "Customer sign in" : portal === "affiliate" ? "Affiliate sign in" : "Welcome to Old Guys Cabinetry";
  const description = portal === "contractor"
    ? "Sign in to save designs, organize customers, and estimate labor."
    : portal === "customer"
      ? "Sign in to see your saved designs and track orders."
      : portal === "affiliate"
        ? "Sign in to your affiliate dashboard."
        : "Sign in to manage orders, pricing, and designs.";

  return (
    <div className="container max-w-lg py-12">
      {showChooser ? <PortalSignInChooser active={portal} affiliateId={storeRecord.data?.id ?? null} /> : null}
      <TestAccountLogin suggested={portal === "contractor" ? "contractor" : portal === "customer" ? "customer" : undefined} />
      <Card>
        <CardHeader className="text-center">
          <CardTitle className="text-2xl">{title}</CardTitle>
          <CardDescription>
            {description}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {profileUnavailable && (
            <div role="alert" className="mb-4 rounded-md border border-amber-300 bg-amber-50 px-3 py-3 text-sm text-amber-950">
              {PROFILE_UNAVAILABLE_MESSAGE}
            </div>
          )}
          {redirectStopped && (
            <div className="mb-4 rounded-md border border-amber-300 bg-amber-50 px-3 py-3 text-sm text-amber-950">
              <p>You're already signed in. We stopped a redirect back to the same page.</p>
              <Button
                type="button"
                variant="outline"
                className="mt-3 w-full bg-background"
                onClick={() => { void supabase.auth.signOut({ scope: "local" }); }}
              >
                Sign out
              </Button>
            </div>
          )}
          <Tabs value={tab} onValueChange={(value) => setTab(value as "login" | "signup")} className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="login">Sign In</TabsTrigger>
              <TabsTrigger value="signup">Create Account</TabsTrigger>
            </TabsList>

            <TabsContent value="login" className="mt-6">
              <form onSubmit={handleLogin} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="login-email">Email</Label>
                  <Input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="you@example.com"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="login-password">Password</Label>
                  <div className="relative">
                    <Input
                      id="login-password"
                      type={showLoginPw ? "text" : "password"}
                      autoComplete="current-password"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="••••••••"
                      className="pr-20"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPw((v) => !v)}
                      className="absolute right-3 top-1/2 inline-flex -translate-y-1/2 items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
                      aria-label={showLoginPw ? "Hide password" : "Show password"}
                    >
                      {showLoginPw ? <><EyeOff className="h-4 w-4" />Hide</> : <><Eye className="h-4 w-4" />Show</>}
                    </button>
                  </div>
                </div>
                <Button
                  type="submit"
                  className="w-full"
                  disabled={pending !== null}
                >
                  {pending === "login" ? (
                    <Spinner className="h-4 w-4" />
                  ) : (
                    "Sign In"
                  )}
                </Button>
              </form>
              <div className="mt-3 text-center">
                <button
                  type="button"
                  className="text-sm font-medium text-primary underline underline-offset-4 hover:text-primary/80"
                  onClick={() => {
                    setResetEmail(loginEmail);
                    setShowResetRequest((value) => !value);
                  }}
                >
                  Forgot password?
                </button>
              </div>
              {showResetRequest && (
                <form onSubmit={handleResetRequest} className="mt-4 space-y-3 rounded-md border bg-muted/30 p-3 text-left">
                  <div>
                    <Label htmlFor="password-reset-email">Account email</Label>
                    <Input
                      id="password-reset-email"
                      type="email"
                      autoComplete="email"
                      value={resetEmail}
                      onChange={(event) => setResetEmail(event.target.value)}
                      placeholder="you@example.com"
                      className="mt-1"
                      required
                    />
                  </div>
                  <Button type="submit" variant="outline" className="w-full" disabled={pending !== null}>
                    {pending === "reset" ? "Sending reset link…" : "Email password-reset link"}
                  </Button>
                </form>
              )}
            </TabsContent>

            <TabsContent value="signup" className="mt-6">
              {confirmEmail ? (
                <div role="status" data-testid="signup-confirmation" className="space-y-3 rounded-md border border-emerald-300 bg-emerald-50 px-3 py-4 text-sm text-emerald-950">
                  <p className="font-semibold">Check your email to confirm your account</p>
                  <p>We sent a confirmation link to <span className="font-medium">{confirmEmail}</span>.</p>
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full bg-background"
                    onClick={() => { void resendConfirmation(); }}
                    disabled={pending !== null || cooldownSeconds > 0}
                  >
                    {pending === "signup" ? "Sending…" : cooldownSeconds > 0 ? `Resend in ${cooldownSeconds}s` : "Resend confirmation email"}
                  </Button>
                  {rateLimited && cooldownSeconds > 0 ? (
                    <p role="alert">{signupRateLimitMessage(cooldownSeconds)}</p>
                  ) : null}
                </div>
              ) : (
              <form onSubmit={handleSignup} noValidate className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="signup-name">Name</Label>
                  <Input
                    id="signup-name"
                    type="text"
                    autoComplete="name"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (fieldErrors.name) setFieldErrors((current) => ({ ...current, name: undefined }));
                    }}
                    placeholder="Your name"
                    aria-invalid={fieldErrors.name ? true : undefined}
                    aria-describedby={fieldErrors.name ? "signup-name-error" : undefined}
                    aria-required={portal === "affiliate" ? true : undefined}
                  />
                  {fieldErrors.name ? <p id="signup-name-error" role="alert" className="text-sm text-destructive">{fieldErrors.name}</p> : null}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="signup-company">
                    Company <span className="text-muted-foreground">(optional)</span>
                  </Label>
                  <Input
                    id="signup-company"
                    type="text"
                    autoComplete="organization"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="Company name"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="signup-email">Email</Label>
                  <Input
                    id="signup-email"
                    type="email"
                    autoComplete="email"
                    value={signupEmail}
                    onChange={(e) => {
                      setSignupEmail(e.target.value);
                      if (fieldErrors.email) setFieldErrors((current) => ({ ...current, email: undefined }));
                    }}
                    placeholder="you@example.com"
                    aria-invalid={fieldErrors.email ? true : undefined}
                    aria-describedby={fieldErrors.email ? "signup-email-error" : undefined}
                  />
                  {fieldErrors.email ? <p id="signup-email-error" role="alert" className="text-sm text-destructive">{fieldErrors.email}</p> : null}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="signup-password">Password</Label>
                  <div className="relative">
                    <Input
                      id="signup-password"
                      type={showSignupPw ? "text" : "password"}
                      autoComplete="new-password"
                      value={signupPassword}
                      onChange={(e) => {
                        setSignupPassword(e.target.value);
                        if (fieldErrors.password) setFieldErrors((current) => ({ ...current, password: undefined }));
                      }}
                      placeholder="At least 8 characters"
                      className="pr-10"
                      aria-invalid={fieldErrors.password ? true : undefined}
                      aria-describedby={fieldErrors.password ? "signup-password-error" : undefined}
                    />
                    <button
                      type="button"
                      onClick={() => setShowSignupPw((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                      aria-label={showSignupPw ? "Hide password" : "Show password"}
                    >
                      {showSignupPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {fieldErrors.password ? <p id="signup-password-error" role="alert" className="text-sm text-destructive">{fieldErrors.password}</p> : null}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="signup-confirm">Confirm password</Label>
                  <div className="relative">
                    <Input
                      id="signup-confirm"
                      type={showConfirmPw ? "text" : "password"}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        if (fieldErrors.confirm) setFieldErrors((current) => ({ ...current, confirm: undefined }));
                      }}
                      placeholder="Re-enter password"
                      className="pr-10"
                      aria-invalid={fieldErrors.confirm ? true : undefined}
                      aria-describedby={fieldErrors.confirm ? "signup-confirm-error" : undefined}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPw((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                      aria-label={showConfirmPw ? "Hide password" : "Show password"}
                    >
                      {showConfirmPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {fieldErrors.confirm ? <p id="signup-confirm-error" role="alert" className="text-sm text-destructive">{fieldErrors.confirm}</p> : null}
                </div>
                {portal === "affiliate" ? (
                  <AffiliateSignupAgreement
                    accepted={agreementAccepted}
                    onAccepted={(value) => {
                      setAgreementAccepted(value);
                      if (fieldErrors.agreement) setFieldErrors((current) => ({ ...current, agreement: undefined }));
                    }}
                    onVersion={rememberAgreementVersion}
                    error={fieldErrors.agreement}
                  />
                ) : null}
                {existingAccount ? (
                  <div role="alert" className="rounded-md border border-amber-300 bg-amber-50 px-3 py-3 text-sm text-amber-950">
                    <p>{ACCOUNT_ALREADY_EXISTS_MESSAGE}</p>
                    <p className="mt-2 flex gap-3">
                      <a href={signInStayHref(window.location.pathname, window.location.search)} className="font-medium underline">Sign in</a>
                      <button
                        type="button"
                        className="font-medium underline"
                        onClick={() => {
                          setResetEmail(signupEmail.trim());
                          setShowResetRequest(true);
                          setTab("login");
                        }}
                      >
                        Reset
                      </button>
                    </p>
                  </div>
                ) : null}
                {rateLimited && cooldownSeconds > 0 ? (
                  <p role="alert" className="text-sm text-destructive">{signupRateLimitMessage(cooldownSeconds)}</p>
                ) : null}
                <Button
                  type="submit"
                  className="w-full"
                  disabled={pending !== null || cooldownSeconds > 0}
                >
                  {pending === "signup" ? (
                    <Spinner className="h-4 w-4" />
                  ) : (
                    "Create Account"
                  )}
                </Button>
              </form>
              )}
            </TabsContent>
          </Tabs>

          <div className="my-6 flex items-center gap-3">
            <div className="h-px flex-1 bg-border" />
            <span className="text-xs uppercase tracking-wide text-muted-foreground">or</span>
            <div className="h-px flex-1 bg-border" />
          </div>

          <Button
            type="button"
            variant="outline"
            className="w-full bg-background gap-2 font-medium"
            onClick={handleGoogle}
            disabled={pending !== null || confirmEmail !== null}
          >
            {pending === "google" ? <Spinner className="h-4 w-4" /> : <GoogleGlyph />}
            Continue with Google
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

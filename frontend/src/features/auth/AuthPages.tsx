import { useState, type FormEvent } from "react";
import {
  Link,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import { ApiError } from "../../lib/api";
import { useAuth } from "./useAuth";

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      await login(email, password);
      const from = (location.state as { from?: string } | null)?.from;
      navigate(from ?? "/", { replace: true });
    } catch (caught) {
      if (caught instanceof ApiError && caught.code === "EMAIL_NOT_VERIFIED") {
        navigate(
          `/verify-email?email=${encodeURIComponent(email.trim().toLowerCase())}&resumed=1`,
          { replace: true },
        );
        return;
      }
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Sign in could not be completed.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthFrame
      eyebrow="Welcome back"
      title="Good to see you again."
      subtitle="Sign in to pick up where the good plans begin."
    >
      <form className="form-stack" onSubmit={submit}>
        <label>
          Email address
          <input
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label>
          Password
          <input
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        {error ? (
          <p className="feedback-error" role="alert">
            {error}
          </p>
        ) : null}
        <button
          className="button button-accent button-wide"
          disabled={isSubmitting}
        >
          {isSubmitting ? "Signing in..." : "Sign in"}
        </button>
      </form>
      <p className="form-switch">
        New here? <Link to="/register">Create an account</Link>
      </p>
    </AuthFrame>
  );
}

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      await register(name, email, password);
      navigate(
        `/verify-email?email=${encodeURIComponent(email.trim().toLowerCase())}`,
      );
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Account could not be created.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthFrame
      eyebrow="Your next chapter"
      title="Get on the list."
      subtitle="Create your account to book the nights you’ll remember."
    >
      <form className="form-stack" onSubmit={submit}>
        <label>
          Your name
          <input
            autoComplete="name"
            minLength={2}
            maxLength={100}
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label>
          Email address
          <input
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label>
          Password
          <input
            type="password"
            autoComplete="new-password"
            minLength={12}
            maxLength={128}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <small>
            12+ characters with uppercase, lowercase, a number and a symbol.
          </small>
        </label>
        {error ? (
          <p className="feedback-error" role="alert">
            {error}
          </p>
        ) : null}
        <button
          className="button button-accent button-wide"
          disabled={isSubmitting}
        >
          {isSubmitting ? "Creating account..." : "Create account"}
        </button>
      </form>
      <p className="form-switch">
        Already have an account? <Link to="/login">Sign in</Link>
      </p>
    </AuthFrame>
  );
}

export function VerifyEmailPage() {
  const { verifyEmail } = useAuth();
  const [searchParams] = useSearchParams();
  const email = searchParams.get("email") ?? "";
  const [code, setCode] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);
    setError(null);
    setIsSubmitting(true);
    try {
      await verifyEmail(email, code);
      setMessage("Email verified. You can sign in now.");
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Email verification failed.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthFrame
      eyebrow="One last step"
      title="Verify your email."
      subtitle={email || "Enter the email address used to register."}
    >
      <form className="form-stack" onSubmit={submit}>
        <label>
          Email address
          <input
            type="email"
            autoComplete="email"
            required
            value={email}
            readOnly={Boolean(searchParams.get("email"))}
            onChange={() => undefined}
          />
        </label>
        <label>
          Verification code
          <input
            aria-label="Verification code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            minLength={6}
            maxLength={6}
            required
            value={code}
            onChange={(e) =>
              setCode(e.target.value.replace(/\D/g, "").slice(0, 6))
            }
          />
        </label>
        <p className="form-hint">Use the six-digit email verification code.</p>
        {error ? (
          <p className="feedback-error" role="alert">
            {error}
          </p>
        ) : null}
        {message ? (
          <p className="feedback-success" role="status">
            {message} <Link to="/login">Sign in</Link>
          </p>
        ) : null}
        <button
          className="button button-accent button-wide"
          disabled={isSubmitting || !email}
        >
          {isSubmitting ? "Verifying..." : "Verify email"}
        </button>
      </form>
    </AuthFrame>
  );
}

function AuthFrame({
  eyebrow,
  title,
  subtitle,
  children,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <section className="auth-page">
      <div className="auth-aside">
        <span className="eyebrow">SIDESTAGE / ACCOUNT</span>
        <p>
          Less scrolling.
          <br />
          <em>More going.</em>
        </p>
        <span className="auth-aside-index">LIVE PLANS, WELL MADE — 05</span>
      </div>
      <div className="auth-panel">
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        <p className="auth-subtitle">{subtitle}</p>
        {children}
      </div>
    </section>
  );
}

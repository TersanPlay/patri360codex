import { FormEvent, useState } from "react";
import { ArrowLeft, LockKeyhole, ShieldCheck } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Button } from "../components/ui/Button";
import { Field, Input } from "../components/ui/Field";
import { Panel } from "../components/ui/Panel";
import { useAuth } from "../context/AuthContext";
import { api } from "../lib/api";

export function LoginPage() {
  const [email, setEmail] = useState("admin@patri360.local");
  const [password, setPassword] = useState("Admin123!");
  const [mfaCode, setMfaCode] = useState("");
  const [challengeToken, setChallengeToken] = useState("");
  const [resetEmail, setResetEmail] = useState("admin@patri360.local");
  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { login, verifyMfaLogin } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? "/app/dashboard";

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const result = await login(email, password);
      if (result?.mfaRequired && result.challengeToken) {
        setChallengeToken(result.challengeToken);
        return;
      }
      navigate(from, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha no login.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleMfa = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      await verifyMfaLogin(challengeToken, mfaCode);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha no MFA.");
    } finally {
      setSubmitting(false);
    }
  };

  const requestReset = async () => {
    const response = await api<{ token?: string }>("/api/auth/password-reset/request", {
      method: "POST",
      json: { email: resetEmail }
    });
    setResetToken(response.token ?? "");
  };

  const confirmReset = async () => {
    await api("/api/auth/password-reset/confirm", {
      method: "POST",
      json: { token: resetToken, password: newPassword }
    });
    setPassword(newPassword);
    setError("");
  };

  return (
    <main className="grid min-h-screen bg-paper px-5 py-8 lg:grid-cols-[0.95fr_1.05fr]">
      <section className="flex flex-col justify-between rounded-md border border-line bg-white/70 p-6">
        <Link to="/" className="inline-flex items-center gap-2 font-mono text-xs uppercase text-muted">
          <ArrowLeft className="h-4 w-4" />
          Voltar
        </Link>
        <div className="max-w-xl py-16">
          <ShieldCheck className="mb-6 h-10 w-10 text-civic" />
          <h1 className="text-4xl font-semibold leading-tight">Painel seguro para controle patrimonial.</h1>
          <p className="mt-5 text-muted">
            Rotas protegidas, cookie HttpOnly, perfis por função e auditoria para cada evento operacional.
          </p>
        </div>
        <div className="grid gap-3 font-mono text-xs uppercase text-muted sm:grid-cols-3">
          <span>Admin</span>
          <span>Gestor</span>
          <span>Usuario</span>
        </div>
      </section>
      <section className="flex items-center justify-center px-0 py-10 lg:px-10">
        <Panel className="w-full max-w-md p-6">
          <div className="mb-6 flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-md bg-civic text-white">
              <LockKeyhole className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-2xl font-semibold">Entrar</h2>
              <p className="font-mono text-xs uppercase text-muted">Patrimônio360</p>
            </div>
          </div>
          {challengeToken ? (
            <form className="space-y-4" onSubmit={handleMfa}>
              <Field label="Código MFA">
                <Input value={mfaCode} onChange={(event) => setMfaCode(event.target.value)} placeholder="000000" />
              </Field>
              {error ? <p className="rounded-md border border-danger/30 bg-danger/10 p-3 text-sm text-danger">{error}</p> : null}
              <Button className="w-full" disabled={submitting}>{submitting ? "Validando..." : "Confirmar MFA"}</Button>
            </form>
          ) : (
            <form className="space-y-4" onSubmit={handleSubmit}>
              <Field label="Email">
                <Input value={email} onChange={(event) => setEmail(event.target.value)} />
              </Field>
              <Field label="Senha">
                <Input type="password" value={password} onChange={(event) => setPassword(event.target.value)} />
              </Field>
              {error ? <p className="rounded-md border border-danger/30 bg-danger/10 p-3 text-sm text-danger">{error}</p> : null}
              <Button className="w-full" disabled={submitting}>
                {submitting ? "Validando..." : "Acessar painel"}
              </Button>
            </form>
          )}
          <div className="mt-6 rounded-md border border-line bg-white/70 p-3">
            <p className="mb-3 font-mono text-[11px] uppercase text-muted">Reset local de senha</p>
            <div className="space-y-3">
              <Input value={resetEmail} onChange={(event) => setResetEmail(event.target.value)} />
              <Button variant="secondary" size="sm" onClick={requestReset}>Gerar token</Button>
              {resetToken ? (
                <>
                  <p className="break-all font-mono text-[11px] text-civic">{resetToken}</p>
                  <Input placeholder="nova senha" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} />
                  <Button size="sm" onClick={confirmReset}>Confirmar reset</Button>
                </>
              ) : null}
            </div>
          </div>
        </Panel>
      </section>
    </main>
  );
}

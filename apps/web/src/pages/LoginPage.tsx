import { FormEvent, useEffect, useState } from "react";
import { ArrowLeft, LockKeyhole, ShieldCheck } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Button } from "../components/ui/Button";
import { Field, Input } from "../components/ui/Field";
import { Panel } from "../components/ui/Panel";
import { useAuth } from "../context/AuthContext";
import { api } from "../lib/api";

export function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mfaCode, setMfaCode] = useState("");
  const [challengeToken, setChallengeToken] = useState("");
  const [resetEmail, setResetEmail] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [error, setError] = useState("");
  const [resetStatus, setResetStatus] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { login, verifyMfaLogin } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? "/app/dashboard";

  useEffect(() => {
    const token = new URLSearchParams(location.search).get("resetToken");
    if (token) {
      setResetToken(token);
      setResetStatus("Token de redefinicao recebido. Informe uma nova senha para concluir.");
    }
  }, [location.search]);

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
    setError("");
    setResetStatus("");
    await api("/api/auth/password-reset/request", { method: "POST", json: { email: resetEmail } });
    setResetStatus("Se o email existir, enviaremos instrucoes de redefinicao.");
  };

  const confirmReset = async () => {
    setError("");
    await api("/api/auth/password-reset/confirm", {
      method: "POST",
      json: { token: resetToken, password: newPassword }
    });
    setPassword(newPassword);
    setResetToken("");
    setNewPassword("");
    setResetStatus("Senha redefinida. Use a nova senha para acessar o painel.");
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
          <span>Usuário</span>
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
            <p className="mb-3 font-mono text-[11px] uppercase text-muted">Redefinicao de senha por email</p>
            <div className="space-y-3">
              <Input type="email" value={resetEmail} onChange={(event) => setResetEmail(event.target.value)} placeholder="email cadastrado" />
              <Button variant="secondary" size="sm" onClick={requestReset}>Enviar instrucoes</Button>
              {resetToken ? (
                <>
                  <Input placeholder="token recebido por email" value={resetToken} onChange={(event) => setResetToken(event.target.value)} />
                  <Input type="password" placeholder="nova senha" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} />
                  <Button size="sm" onClick={confirmReset}>Confirmar reset</Button>
                </>
              ) : null}
              {!resetToken ? <Input placeholder="colar token manualmente" value={resetToken} onChange={(event) => setResetToken(event.target.value)} /> : null}
              {resetStatus ? <p className="rounded-md border border-civic/20 bg-civic/10 p-2 text-sm text-civic">{resetStatus}</p> : null}
            </div>
          </div>
        </Panel>
      </section>
    </main>
  );
}

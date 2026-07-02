import { FormEvent, useEffect, useState } from "react";
import { KeyRound, QrCode, Save, ShieldCheck, Trash2, UserPlus } from "lucide-react";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Dialog } from "../components/ui/Dialog";
import { Field, Input } from "../components/ui/Field";
import { Panel, SectionHeader } from "../components/ui/Panel";
import { CustomSelect } from "../components/ui/Select";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import type { PermissionGroup, Role, User } from "../types";

const emptyUser = {
  id: "",
  name: "",
  email: "",
  role: "USUARIO" as Role,
  position: "",
  phone: "",
  password: "Patri360@123",
  active: true
};

export function UsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [permissions, setPermissions] = useState<PermissionGroup[]>([]);
  const [form, setForm] = useState(emptyUser);
  const [editing, setEditing] = useState(false);
  const [resetUser, setResetUser] = useState<User | null>(null);
  const [deleteUser, setDeleteUser] = useState<User | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [resetPassword, setResetPassword] = useState("Patri360@123");
  const [mfaQr, setMfaQr] = useState("");
  const [mfaCode, setMfaCode] = useState("");
  const [message, setMessage] = useState("");
  const { user } = useAuth();

  const load = async () => {
    const [usersResponse, permissionsResponse] = await Promise.all([
      api<{ data: User[] }>("/api/users"),
      api<{ data: PermissionGroup[] }>("/api/permissions")
    ]);
    setUsers(usersResponse.data);
    setPermissions(permissionsResponse.data);
  };

  useEffect(() => {
    void load();
  }, []);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (editing) {
      await api(`/api/users/${form.id}`, { method: "PUT", json: form });
      setMessage("Usuário atualizado.");
    } else {
      const response = await api<{ data: User; initialPassword: string }>("/api/users", { method: "POST", json: form });
      setMessage(`Usuário criado. Senha inicial: ${response.initialPassword}`);
    }
    setForm(emptyUser);
    setEditing(false);
    await load();
  };

  const toggleActive = async (target: User) => {
    await api(`/api/users/${target.id}/active`, { method: "PATCH", json: { active: !target.active } });
    await load();
  };

  const confirmDelete = async () => {
    if (!deleteUser) return;
    setDeleting(true);
    try {
      await api(`/api/users/${deleteUser.id}`, { method: "DELETE" });
      if (form.id === deleteUser.id) {
        setForm(emptyUser);
        setEditing(false);
      }
      setMessage("Usuário excluído. O histórico foi preservado.");
      setDeleteUser(null);
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Não foi possível excluir o usuário.");
    } finally {
      setDeleting(false);
    }
  };

  const savePassword = async () => {
    if (!resetUser) return;
    await api(`/api/users/${resetUser.id}/password`, { method: "PATCH", json: { password: resetPassword } });
    setResetUser(null);
    setMessage("Senha redefinida pelo administrador.");
  };

  const requestReset = async () => {
    await api("/api/auth/password-reset/request", {
      method: "POST",
      json: { email: form.email || user?.email }
    });
    setMessage("Se o email existir, as instrucoes de reset foram enviadas.");
  };

  const setupMfa = async () => {
    const response = await api<{ qrDataUrl: string }>("/api/auth/mfa/setup", { method: "POST" });
    setMfaQr(response.qrDataUrl);
  };

  const confirmMfa = async () => {
    await api("/api/auth/mfa/confirm", { method: "POST", json: { code: mfaCode } });
    setMessage("MFA ativado para sua conta.");
    setMfaQr("");
    setMfaCode("");
    await load();
  };

  return (
    <>
      <SectionHeader title="Usuários e Permissões" eyebrow="autenticação, perfis e MFA" />
      {message ? <p className="mb-4 rounded-md border border-civic/20 bg-civic/10 p-3 text-sm text-civic">{message}</p> : null}
      <div className="grid gap-4 xl:grid-cols-[420px_1fr]">
        <Panel className="p-5">
          <h2 className="mb-4 text-lg font-semibold">{editing ? "Editar usuário" : "Novo usuário"}</h2>
          <form className="space-y-4" onSubmit={submit}>
            <Field label="Nome">
              <Input required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
            </Field>
            <Field label="Email">
              <Input required type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} />
            </Field>
            <Field label="Perfil">
              <CustomSelect
                value={form.role}
                onChange={(value) => setForm({ ...form, role: value as Role })}
                options={["ADMIN", "GESTOR", "USUARIO"].map((value) => ({ label: value, value }))}
              />
            </Field>
            <Field label="Cargo">
              <Input value={form.position} onChange={(event) => setForm({ ...form, position: event.target.value })} />
            </Field>
            <Field label="Telefone">
              <Input value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} />
            </Field>
            {!editing ? (
              <Field label="Senha inicial">
                <Input value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} />
              </Field>
            ) : null}
            <Button className="w-full">
              {editing ? <Save className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
              {editing ? "Salvar usuário" : "Criar usuário"}
            </Button>
            {editing ? (
              <Button type="button" className="w-full" variant="secondary" onClick={() => { setEditing(false); setForm(emptyUser); }}>
                Cancelar edição
              </Button>
            ) : null}
          </form>
        </Panel>

        <div className="space-y-4">
          <Panel className="p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold">Usuários cadastrados</h2>
              <Badge tone="success">{users.length} contas</Badge>
            </div>
            <div className="space-y-3">
              {users.map((item) => (
                <article key={item.id} className="rounded-md border border-line bg-white/70 p-3">
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                    <div>
                      <p className="font-semibold">{item.name}</p>
                      <p className="font-mono text-xs text-muted">{item.email}</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <Badge tone={item.active ? "success" : "danger"}>{item.active ? "ativo" : "inativo"}</Badge>
                        <Badge>{item.role}</Badge>
                        {item.mfaEnabled ? <Badge tone="success">MFA</Badge> : null}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setForm({
                            ...emptyUser,
                            id: item.id,
                            name: item.name,
                            email: item.email,
                            role: item.role,
                            position: item.position ?? "",
                            phone: item.phone ?? "",
                            active: item.active ?? true,
                            password: ""
                          });
                          setEditing(true);
                        }}
                      >
                        Editar
                      </Button>
                      <Button size="sm" variant="secondary" onClick={() => setResetUser(item)}>
                        <KeyRound className="h-4 w-4" />
                        Senha
                      </Button>
                      <Button size="sm" variant={item.active ? "danger" : "secondary"} onClick={() => void toggleActive(item)}>
                        {item.active ? "Desativar" : "Ativar"}
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        disabled={item.id === user?.id}
                        title={item.id === user?.id ? "Você não pode excluir sua própria conta." : undefined}
                        onClick={() => setDeleteUser(item)}
                      >
                        <Trash2 className="h-4 w-4" />
                        Excluir
                      </Button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </Panel>

          <Panel className="p-5">
            <div className="mb-4 flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-civic" />
              <h2 className="text-lg font-semibold">Permissões por perfil</h2>
            </div>
            <div className="grid gap-3 lg:grid-cols-3">
              {permissions.map((group) => (
                <div key={group.role} className="rounded-md border border-line bg-white/70 p-3">
                  <Badge tone={group.role === "ADMIN" ? "success" : "neutral"}>{group.role}</Badge>
                  <ul className="mt-3 space-y-2 text-sm text-muted">
                    {group.permissions.map((permission) => (
                      <li key={permission}>• {permission}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </Panel>

          <Panel className="p-5">
            <h2 className="mb-4 text-lg font-semibold">MFA e reset local</h2>
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="rounded-md border border-line bg-white/70 p-3">
                <Button variant="secondary" onClick={setupMfa}>
                  <QrCode className="h-4 w-4" />
                  Configurar meu MFA
                </Button>
                {mfaQr ? (
                  <div className="mt-4">
                    <img src={mfaQr} alt="QR MFA" className="h-40 w-40 rounded-md border border-line bg-white p-2" />
                    <Field label="Código TOTP">
                      <Input value={mfaCode} onChange={(event) => setMfaCode(event.target.value)} />
                    </Field>
                    <Button className="mt-3" onClick={confirmMfa}>Confirmar MFA</Button>
                  </div>
                ) : null}
              </div>
              <div className="rounded-md border border-line bg-white/70 p-3">
                <p className="mb-3 text-sm text-muted">Enviar instrucoes de reset para o email informado no formulario.</p>
                <Button variant="secondary" onClick={requestReset}>Enviar reset por email</Button>
              </div>
            </div>
          </Panel>
        </div>
      </div>

      <Dialog open={Boolean(resetUser)} title={`Redefinir senha · ${resetUser?.name ?? ""}`} onClose={() => setResetUser(null)}>
        <div className="space-y-4">
          <Field label="Nova senha">
            <Input value={resetPassword} onChange={(event) => setResetPassword(event.target.value)} />
          </Field>
          <Button onClick={savePassword}>
            <KeyRound className="h-4 w-4" />
            Salvar nova senha
          </Button>
        </div>
      </Dialog>

      <Dialog open={Boolean(deleteUser)} title={`Excluir usuário - ${deleteUser?.name ?? ""}`} onClose={() => setDeleteUser(null)}>
        <div className="space-y-4">
          <p className="text-sm text-muted">
            Esta ação remove o usuário da lista, bloqueia o acesso ao sistema e preserva os registros históricos vinculados à conta.
          </p>
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setDeleteUser(null)}>
              Cancelar
            </Button>
            <Button type="button" variant="danger" disabled={deleting} onClick={confirmDelete}>
              <Trash2 className="h-4 w-4" />
              {deleting ? "Excluindo..." : "Excluir usuário"}
            </Button>
          </div>
        </div>
      </Dialog>
    </>
  );
}

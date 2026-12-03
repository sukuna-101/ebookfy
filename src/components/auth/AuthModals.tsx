import React, { useState } from 'react';
import { Lock, LogOut, Trash2, UserCheck, X } from 'lucide-react';
import { authService } from '../../services/authService';
import type { LocalUser } from '../../types/ebookfy';

export const AuthModal: React.FC<{
  mode: 'auth' | 'edit';
  activeUser: LocalUser | null;
  existingUsers: LocalUser[];
  onClose: () => void;
  onAuthSuccess: (user: LocalUser | null) => void;
}> = ({ mode, activeUser, existingUsers, onClose, onAuthSuccess }) => {
  const [tab, setTab] = useState<'register' | 'login'>(
    existingUsers.length > 0 ? 'login' : 'register'
  );
  const [username, setUsername] = useState(activeUser?.username || '');
  const [displayName, setDisplayName] = useState(activeUser?.displayName || '');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [avatarDataUrl, setAvatarDataUrl] = useState<string | null>(
    activeUser?.avatarDataUrl || null
  );
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAvatarDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const user = await authService.registerLocalAccount({
        username,
        displayName,
        password,
        confirmPassword,
        avatarDataUrl,
      });
      onAuthSuccess(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao criar conta local.');
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const user = await authService.loginLocalAccount(username, password);
      onAuthSuccess(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao entrar.');
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeUser) return;
    setError('');
    setMessage('');
    try {
      let updated = await authService.updateProfile(activeUser.id, {
        displayName,
        avatarDataUrl,
      });
      if (newPassword) {
        updated = await authService.changePassword(
          activeUser.id,
          currentPassword,
          newPassword,
          confirmPassword
        );
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
      }
      setMessage('Perfil local atualizado.');
      onAuthSuccess(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao atualizar perfil.');
    }
  };

  const handleDeleteProfile = async () => {
    if (!activeUser) return;
    if (
      !window.confirm(
        `Excluir o perfil local @${activeUser.username}? Sua biblioteca importada permanecerá no dispositivo.`
      )
    ) {
      return;
    }
    await authService.deleteProfile(activeUser.id);
    onAuthSuccess(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="gothic-panel-crimson max-h-[90vh] w-full max-w-md overflow-y-auto p-6 text-[#F5EFF1]">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <h2 className="font-gothic-display text-lg font-semibold">
            {mode === 'edit' && activeUser ? 'Editar perfil local' : 'Conta local Ebookfy'}
          </h2>
          <button type="button" onClick={onClose} aria-label="Fechar modal de perfil">
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-3 rounded-lg border border-white/10 bg-[#080607] p-2.5 text-[11px] leading-relaxed text-[#A89DA2]">
          Esta conta é armazenada exclusivamente neste dispositivo com derivação de chave PBKDF2 e
          salt individual. Ela não é enviada nem sincronizada automaticamente entre outros
          dispositivos.
        </p>

        {error && (
          <div className="mt-3 rounded-lg border border-[#E5092D] bg-[#390D18]/80 px-3 py-2 text-xs text-white">
            {error}
          </div>
        )}
        {message && (
          <div className="mt-3 rounded-lg border border-emerald-500/40 bg-emerald-950/40 px-3 py-2 text-xs text-emerald-200">
            {message}
          </div>
        )}

        {mode === 'edit' && activeUser ? (
          <form onSubmit={handleSaveProfile} className="mt-4 space-y-4">
            <div className="flex items-center gap-3">
              {avatarDataUrl ? (
                <img
                  src={avatarDataUrl}
                  alt={displayName}
                  className="h-14 w-14 rounded-full border border-[#E5092D] object-cover"
                />
              ) : (
                <div className="flex h-14 w-14 items-center justify-center rounded-full border border-[#E5092D] bg-[#390D18] text-sm font-semibold">
                  {displayName.slice(0, 2).toUpperCase()}
                </div>
              )}
              <label className="cursor-pointer rounded-lg border border-white/15 bg-[#080607] px-3 py-1.5 text-xs hover:border-[#E5092D]">
                <span>Alterar foto</span>
                <input type="file" accept="image/*" onChange={handleAvatarChange} className="hidden" />
              </label>
            </div>

            <label className="block space-y-1 text-xs">
              <span className="text-[#A89DA2]">Nome de exibição</span>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#080607] px-3 py-2 text-sm"
              />
            </label>

            <div className="space-y-2 border-t border-white/10 pt-3">
              <span className="block text-xs font-medium text-[#A89DA2]">
                Alterar senha (opcional)
              </span>
              <input
                type="password"
                placeholder="Senha atual"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#080607] px-3 py-2 text-xs"
              />
              <input
                type="password"
                placeholder="Nova senha (mín. 6 caracteres)"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#080607] px-3 py-2 text-xs"
              />
              <input
                type="password"
                placeholder="Confirmar nova senha"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#080607] px-3 py-2 text-xs"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    authService.logout();
                    onAuthSuccess(null);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-3 py-2 text-xs text-[#A89DA2] hover:text-white"
                >
                  <LogOut className="h-3.5 w-3.5" /> Sair
                </button>
                <button
                  type="button"
                  onClick={handleDeleteProfile}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#E5092D]/50 px-3 py-2 text-xs text-[#FF173D]"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Excluir perfil
                </button>
              </div>
              <button type="submit" className="gothic-btn-primary rounded-lg px-4 py-2 text-xs font-medium">
                Salvar
              </button>
            </div>
          </form>
        ) : (
          <div className="mt-4 space-y-4">
            <div className="grid grid-cols-2 gap-2 rounded-lg bg-[#080607] p-1 text-xs">
              <button
                type="button"
                onClick={() => {
                  setTab('register');
                  setError('');
                }}
                className={`rounded-md py-1.5 font-medium ${
                  tab === 'register' ? 'bg-[#650D20] text-white' : 'text-[#A89DA2]'
                }`}
              >
                Criar conta
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('login');
                  setError('');
                }}
                className={`rounded-md py-1.5 font-medium ${
                  tab === 'login' ? 'bg-[#650D20] text-white' : 'text-[#A89DA2]'
                }`}
              >
                Entrar
              </button>
            </div>

            {tab === 'register' ? (
              <form onSubmit={handleRegister} className="space-y-3">
                <div className="flex items-center gap-3">
                  {avatarDataUrl ? (
                    <img
                      src={avatarDataUrl}
                      alt="Prévia da foto"
                      className="h-12 w-12 rounded-full border border-[#E5092D] object-cover"
                    />
                  ) : (
                    <div className="flex h-12 w-12 items-center justify-center rounded-full border border-white/15 bg-[#080607] text-xs text-[#A89DA2]">
                      Foto
                    </div>
                  )}
                  <label className="cursor-pointer rounded-lg border border-white/15 bg-[#080607] px-3 py-1.5 text-xs hover:border-[#E5092D]">
                    <span>Escolher foto de perfil</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleAvatarChange}
                      className="hidden"
                    />
                  </label>
                </div>

                <label className="block space-y-1 text-xs">
                  <span className="text-[#A89DA2]">Nome de usuário</span>
                  <input
                    type="text"
                    required
                    placeholder="ex.: leitor_gotico"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full rounded-lg border border-white/15 bg-[#080607] px-3 py-2 text-sm"
                  />
                </label>

                <label className="block space-y-1 text-xs">
                  <span className="text-[#A89DA2]">Nome de exibição</span>
                  <input
                    type="text"
                    required
                    placeholder="Seu nome"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="w-full rounded-lg border border-white/15 bg-[#080607] px-3 py-2 text-sm"
                  />
                </label>

                <label className="block space-y-1 text-xs">
                  <span className="text-[#A89DA2]">Senha</span>
                  <input
                    type="password"
                    required
                    placeholder="Mínimo 6 caracteres"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-lg border border-white/15 bg-[#080607] px-3 py-2 text-sm"
                  />
                </label>

                <label className="block space-y-1 text-xs">
                  <span className="text-[#A89DA2]">Confirmar senha</span>
                  <input
                    type="password"
                    required
                    placeholder="Repita a senha"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full rounded-lg border border-white/15 bg-[#080607] px-3 py-2 text-sm"
                  />
                </label>

                <button
                  type="submit"
                  className="gothic-btn-primary w-full rounded-lg py-2.5 text-sm font-medium"
                >
                  Criar perfil local
                </button>
              </form>
            ) : (
              <form onSubmit={handleLogin} className="space-y-3">
                {existingUsers.length > 0 && (
                  <div className="space-y-1">
                    <span className="text-xs text-[#A89DA2]">Perfis neste dispositivo:</span>
                    <div className="flex flex-wrap gap-1.5">
                      {existingUsers.map((u) => (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => setUsername(u.username)}
                          className="rounded-lg border border-white/15 bg-[#080607] px-2.5 py-1 text-xs hover:border-[#E5092D]"
                        >
                          @{u.username}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <label className="block space-y-1 text-xs">
                  <span className="text-[#A89DA2]">Nome de usuário</span>
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full rounded-lg border border-white/15 bg-[#080607] px-3 py-2 text-sm"
                  />
                </label>

                <label className="block space-y-1 text-xs">
                  <span className="text-[#A89DA2]">Senha</span>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-lg border border-white/15 bg-[#080607] px-3 py-2 text-sm"
                  />
                </label>

                <button
                  type="submit"
                  className="gothic-btn-primary inline-flex w-full items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-medium"
                >
                  <UserCheck className="h-4 w-4" /> Entrar
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export const LockScreen: React.FC<{
  user: LocalUser;
  onUnlocked: () => void;
}> = ({ user, onUnlocked }) => {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const ok = await authService.verifyUserPassword(user.id, password);
    if (!ok) {
      setError('Senha incorreta.');
      return;
    }
    authService.setSessionLocked(false);
    onUnlocked();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#080607] p-4 text-[#F5EFF1]">
      <form
        onSubmit={handleUnlock}
        className="gothic-panel-crimson w-full max-w-sm space-y-4 p-6 text-center"
      >
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#390D18] text-[#FF173D]">
          <Lock className="h-5 w-5" />
        </div>
        <div>
          <h2 className="font-gothic-display text-lg font-semibold">Ebookfy Bloqueado</h2>
          <p className="mt-1 text-xs text-[#A89DA2]">
            Digite a senha do perfil @{user.username} para continuar.
          </p>
        </div>
        {error && <p className="text-xs text-[#FF173D]">{error}</p>}
        <input
          type="password"
          required
          autoFocus
          placeholder="Senha local"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full rounded-lg border border-white/15 bg-[#080607] px-3 py-2.5 text-sm text-[#F5EFF1]"
        />
        <button type="submit" className="gothic-btn-primary w-full rounded-lg py-2.5 text-sm font-medium">
          Desbloquear biblioteca
        </button>
      </form>
    </div>
  );
};

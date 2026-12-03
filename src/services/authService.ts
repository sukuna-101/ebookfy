import { dbRepo } from '../db/ebookfyDb';
import type { LocalUser } from '../types/ebookfy';
import { derivePasswordHash, verifyPassword } from '../utils/cryptoAuth';

const ACTIVE_USER_KEY = 'ebookfy_active_user_id';
const SESSION_LOCKED_KEY = 'ebookfy_session_locked';

export const authService = {
  getActiveUserId(): string | null {
    return localStorage.getItem(ACTIVE_USER_KEY);
  },

  isSessionLocked(): boolean {
    return localStorage.getItem(SESSION_LOCKED_KEY) === '1';
  },

  setSessionLocked(locked: boolean): void {
    if (locked) {
      localStorage.setItem(SESSION_LOCKED_KEY, '1');
    } else {
      localStorage.removeItem(SESSION_LOCKED_KEY);
    }
  },

  async getActiveUser(): Promise<LocalUser | null> {
    const id = this.getActiveUserId();
    if (!id) return null;
    const user = await dbRepo.getUserById(id);
    return user || null;
  },

  async registerLocalAccount(input: {
    username: string;
    displayName: string;
    password: string;
    confirmPassword: string;
    avatarDataUrl: string | null;
  }): Promise<LocalUser> {
    const username = input.username.trim().toLowerCase();
    const displayName = input.displayName.trim();

    if (username.length < 3) {
      throw new Error('O nome de usuário deve ter pelo menos 3 caracteres.');
    }
    if (!/^[a-z0-9._-]+$/i.test(username)) {
      throw new Error('Use apenas letras, números, ponto, hífen ou sublinhado no usuário.');
    }
    if (displayName.length < 2) {
      throw new Error('Informe um nome de exibição válido.');
    }
    if (input.password.length < 6) {
      throw new Error('A senha deve ter no mínimo 6 caracteres.');
    }
    if (input.password !== input.confirmPassword) {
      throw new Error('A confirmação de senha não corresponde.');
    }

    const existing = await dbRepo.getUserByUsername(username);
    if (existing) {
      throw new Error('Este nome de usuário já existe neste dispositivo.');
    }

    const { hash, salt, iterations } = await derivePasswordHash(input.password);
    const user: LocalUser = {
      id: crypto.randomUUID(),
      username,
      displayName,
      avatarDataUrl: input.avatarDataUrl,
      passwordHash: hash,
      salt,
      iterations,
      lockEnabled: false,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    await dbRepo.saveUser(user);
    localStorage.setItem(ACTIVE_USER_KEY, user.id);
    this.setSessionLocked(false);
    return user;
  },

  async loginLocalAccount(usernameInput: string, password: string): Promise<LocalUser> {
    const username = usernameInput.trim().toLowerCase();
    if (!username || !password) {
      throw new Error('Preencha usuário e senha.');
    }

    const user = await dbRepo.getUserByUsername(username);
    if (!user) {
      throw new Error('Usuário local não encontrado neste dispositivo.');
    }

    const ok = await verifyPassword(password, user.passwordHash, user.salt, user.iterations);
    if (!ok) {
      throw new Error('Senha incorreta.');
    }

    localStorage.setItem(ACTIVE_USER_KEY, user.id);
    this.setSessionLocked(false);
    return user;
  },

  logout(): void {
    localStorage.removeItem(ACTIVE_USER_KEY);
    this.setSessionLocked(false);
  },

  async updateProfile(
    userId: string,
    updates: { displayName?: string; avatarDataUrl?: string | null; lockEnabled?: boolean }
  ): Promise<LocalUser> {
    const user = await dbRepo.getUserById(userId);
    if (!user) throw new Error('Perfil não encontrado.');

    const updated: LocalUser = {
      ...user,
      displayName: updates.displayName !== undefined ? updates.displayName.trim() : user.displayName,
      avatarDataUrl:
        updates.avatarDataUrl !== undefined ? updates.avatarDataUrl : user.avatarDataUrl,
      lockEnabled: updates.lockEnabled !== undefined ? updates.lockEnabled : user.lockEnabled,
      updatedAt: Date.now(),
    };
    await dbRepo.saveUser(updated);
    return updated;
  },

  async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
    confirmPassword: string
  ): Promise<LocalUser> {
    const user = await dbRepo.getUserById(userId);
    if (!user) throw new Error('Perfil não encontrado.');

    const valid = await verifyPassword(
      currentPassword,
      user.passwordHash,
      user.salt,
      user.iterations
    );
    if (!valid) {
      throw new Error('Senha atual incorreta.');
    }
    if (newPassword.length < 6) {
      throw new Error('A nova senha deve ter no mínimo 6 caracteres.');
    }
    if (newPassword !== confirmPassword) {
      throw new Error('A confirmação da nova senha não confere.');
    }

    const { hash, salt, iterations } = await derivePasswordHash(newPassword);
    const updated: LocalUser = {
      ...user,
      passwordHash: hash,
      salt,
      iterations,
      updatedAt: Date.now(),
    };
    await dbRepo.saveUser(updated);
    return updated;
  },

  async verifyUserPassword(userId: string, password: string): Promise<boolean> {
    const user = await dbRepo.getUserById(userId);
    if (!user) return false;
    return verifyPassword(password, user.passwordHash, user.salt, user.iterations);
  },

  async deleteProfile(userId: string): Promise<void> {
    await dbRepo.deleteUser(userId);
    if (this.getActiveUserId() === userId) {
      this.logout();
    }
  },
};

"use client";

import { useActionState, useState } from "react";
import { signIn, signInWithGithub, signInWithGoogle, signUp } from "./actions";

const initialState = { error: null, success: false };

export default function AuthPage() {
  const [tab, setTab] = useState<"in" | "up">("in");
  const [signInState, signInAction, signInPending] = useActionState(
    signIn,
    initialState
  );
  const [signUpState, signUpAction, signUpPending] = useActionState(
    signUp,
    initialState
  );

  if (signUpState.success) {
    return (
      <div className="av-auth-wrap fade-in">
        <div className="auth-card">
          <div className="auth-header">
            <div className="mark"></div>
            <h2 className="neon-cyan">ARCADE VAULT</h2>
          </div>
          <p style={{ textAlign: "center", marginTop: 16 }}>
            Revisa tu correo para confirmar la cuenta antes de entrar al vault.
          </p>
        </div>
      </div>
    );
  }

  const activeError = tab === "in" ? signInState.error : signUpState.error;

  return (
    <div className="av-auth-wrap fade-in">
      <div className="auth-card">
        <div className="auth-header">
          <div className="mark"></div>
          <h2 className="neon-cyan">ARCADE VAULT</h2>
          <div
            className="mono"
            style={{
              fontSize: 11,
              color: "var(--ink-faint)",
              letterSpacing: "0.16em",
              marginTop: 6,
            }}
          >
            ACCESO AL SISTEMA · v2.6
          </div>
        </div>

        <div className="auth-tabs">
          <button
            type="button"
            className={tab === "in" ? "on" : ""}
            onClick={() => setTab("in")}
          >
            INICIAR SESIÓN
          </button>
          <button
            type="button"
            className={tab === "up" ? "on" : ""}
            onClick={() => setTab("up")}
          >
            CREAR CUENTA
          </button>
        </div>

        {activeError && (
          <div
            style={{
              marginTop: 12,
              padding: "10px 12px",
              border: "1px solid var(--magenta)",
              color: "var(--magenta)",
              fontSize: 12,
            }}
          >
            {activeError}
          </div>
        )}

        {tab === "in" ? (
          <form action={signInAction}>
            <div className="field">
              <label>Correo electrónico</label>
              <input type="email" name="email" placeholder="jugador@vault.gg" required />
            </div>
            <div className="field">
              <label>Contraseña</label>
              <input type="password" name="password" placeholder="••••••••" required />
            </div>

            <button
              className="btn lg"
              type="submit"
              disabled={signInPending}
              style={{ width: "100%", marginTop: 8 }}
            >
              {signInPending ? "ENTRANDO…" : "ENTRAR AL VAULT"}
            </button>
          </form>
        ) : (
          <form action={signUpAction}>
            <div className="field">
              <label>Usuario</label>
              <input
                name="username"
                placeholder="px_kai"
                pattern="[A-Za-z0-9_]{3,16}"
                title="3 a 16 caracteres: letras, números o guion bajo"
                required
              />
            </div>
            <div className="field slide-in">
              <label>Correo electrónico</label>
              <input type="email" name="email" placeholder="jugador@vault.gg" required />
            </div>
            <div className="field">
              <label>Contraseña</label>
              <input
                type="password"
                name="password"
                placeholder="••••••••"
                minLength={6}
                required
              />
            </div>

            <button
              className="btn lg"
              type="submit"
              disabled={signUpPending}
              style={{ width: "100%", marginTop: 8 }}
            >
              {signUpPending ? "CREANDO…" : "CREAR Y JUGAR"}
            </button>
          </form>
        )}

        <button className="btn ghost" type="button" style={{ width: "100%", marginTop: 10 }}>
          JUGAR COMO INVITADO
        </button>

        <div className="auth-divider">O CONTINÚA CON</div>
        <div className="social">
          <form action={signInWithGoogle}>
            <button className="btn ghost" type="submit" style={{ width: "100%" }}>
              ◆ GOOGLE
            </button>
          </form>
          <form action={signInWithGithub}>
            <button className="btn ghost" type="submit" style={{ width: "100%" }}>
              ▣ GITHUB
            </button>
          </form>
        </div>

        <div
          style={{
            marginTop: 18,
            textAlign: "center",
            fontSize: 11,
            color: "var(--ink-faint)",
            letterSpacing: "0.1em",
          }}
        >
          AL ENTRAR ACEPTAS LOS TÉRMINOS DEL SALÓN ARCADE
        </div>
      </div>
    </div>
  );
}

import { useState } from "react";
import SmartWarehouse from "./SmartWarehouse";
import "./App.css";

const DEMO_USERNAME = "admin";
const DEMO_PASSWORD = "admin123";

function LoginScreen({ onLogin }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = (event) => {
    event.preventDefault();

    const user = username.trim();
    if (!user || !password) {
      setError("Enter both username and password.");
      return;
    }

    if (user !== DEMO_USERNAME || password !== DEMO_PASSWORD) {
      setError("Invalid username or password.");
      return;
    }

    setError("");
    onLogin();
  };

  return (
    <div className="auth-shell">
      <div className="auth-card">
        <img
          className="college-banner-img"
          src="/ramachandra-header-original.jpeg"
          alt="Ramachandra College of Engineering header"
        />
        <p className="brand-subtitle">Artificial intelligence and data science</p>

        <form className="auth-form" onSubmit={handleSubmit}>
          <label className="auth-label" htmlFor="username">
            Username
          </label>
          <input
            id="username"
            className="auth-input"
            type="text"
            autoComplete="username"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            placeholder="Enter username"
          />

          <label className="auth-label" htmlFor="password">
            Password
          </label>
          <input
            id="password"
            className="auth-input"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Enter password"
          />

          {error ? <p className="auth-error">{error}</p> : null}

          <button className="auth-button" type="submit">
            Login
          </button>
        </form>

        <p className="auth-hint">Demo credentials: admin / admin123</p>
      </div>
      <div className="login-footer-credit">Designed by Team Dataminds</div>
    </div>
  );
}

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  if (!isAuthenticated) {
    return <LoginScreen onLogin={() => setIsAuthenticated(true)} />;
  }

  return <SmartWarehouse />;
}

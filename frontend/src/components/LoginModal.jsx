import React, { useState } from 'react';
import axios from 'axios';
import {
  X,
  Lock,
  Mail,
  User,
  Shield,
  ShieldCheck,
  Zap,
  ArrowRight,
  KeyRound,
  AlertCircle,
} from 'lucide-react';

export default function LoginModal({ isOpen, onClose, onLoginSuccess }) {
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState('OPERATOR');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      if (isRegister) {
        const res = await axios.post('/api/auth/register', {
          email,
          password,
          full_name: fullName,
          role,
        });
        onLoginSuccess(res.data.user, res.data.access_token);
        onClose();
      } else {
        const res = await axios.post('/api/auth/login', {
          email,
          password,
        });
        onLoginSuccess(res.data.user, res.data.access_token);
        onClose();
      }
    } catch (err) {
      const msg = err.response?.data?.detail || 'Authentication failed. Please check credentials.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  // Quick 1-Click Demo Login
  const handleQuickDemo = async (demoEmail, demoPass) => {
    setError(null);
    setLoading(true);
    try {
      const res = await axios.post('/api/auth/login', {
        email: demoEmail,
        password: demoPass,
      });
      onLoginSuccess(res.data.user, res.data.access_token);
      onClose();
    } catch (err) {
      setError('Demo login failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md">
      <div className="bg-[#0c1427]/95 border border-slate-700/80 rounded-2xl shadow-2xl max-w-md w-full p-6 relative overflow-hidden backdrop-blur-2xl">
        {/* Subtle Decorative Gradient Aura */}
        <div className="absolute top-0 right-0 w-32 h-32 bg-cyan-500/10 rounded-full blur-2xl pointer-events-none"></div>

        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Header */}
        <div className="text-center mb-6">
          <div className="inline-flex p-3 rounded-2xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 mb-3 shadow-glow-cyan">
            <Lock className="h-6 w-6" />
          </div>
          <h3 className="text-xl font-extrabold text-white tracking-tight">
            {isRegister ? 'Create HydroSense Account' : 'Secure Groundwater Portal Access'}
          </h3>
          <p className="text-xs text-slate-400 mt-1">
            Role-Based Access Control (RBAC) • JWT Encrypted Session
          </p>
        </div>

        {/* 1-Click Demo Logins (Super convenient for recruiters & live demo) */}
        {!isRegister && (
          <div className="mb-6 p-3.5 rounded-xl bg-[#111e38]/80 border border-slate-700/70 space-y-2">
            <div className="text-[11px] font-bold text-amber-400 uppercase tracking-wider flex items-center space-x-1.5">
              <Zap className="h-3.5 w-3.5" />
              <span>Instant 1-Click Demo Access:</span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <button
                type="button"
                onClick={() => handleQuickDemo('admin@hydrosense.ai', 'Admin@2026')}
                className="p-2 rounded-lg bg-slate-800/80 hover:bg-slate-700 border border-slate-700 text-left transition cursor-pointer"
              >
                <div className="font-bold text-cyan-300">👑 Chief Admin</div>
                <div className="text-[10px] text-slate-400">Full Resolution & Controls</div>
              </button>

              <button
                type="button"
                onClick={() => handleQuickDemo('officer@hydrosense.ai', 'Officer@2026')}
                className="p-2 rounded-lg bg-slate-800/80 hover:bg-slate-700 border border-slate-700 text-left transition cursor-pointer"
              >
                <div className="font-bold text-emerald-300">🛠️ Field Officer</div>
                <div className="text-[10px] text-slate-400">Telemetry & Analytics</div>
              </button>
            </div>
          </div>
        )}

        {/* Error Alert */}
        {error && (
          <div className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center space-x-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
            <span>{error}</span>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {isRegister && (
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Full Name</label>
              <div className="relative">
                <User className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  placeholder="e.g. Dr. Rajesh Sharma"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full bg-[#111e38] border border-slate-700 text-slate-200 text-xs rounded-xl pl-9 pr-3 py-2.5 focus:outline-none focus:border-cyan-500"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">Official Email</label>
            <div className="relative">
              <Mail className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                placeholder="name@hydrosense.ai"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-[#111e38] border border-slate-700 text-slate-200 text-xs rounded-xl pl-9 pr-3 py-2.5 focus:outline-none focus:border-cyan-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">Password</label>
            <div className="relative">
              <KeyRound className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-[#111e38] border border-slate-700 text-slate-200 text-xs rounded-xl pl-9 pr-3 py-2.5 focus:outline-none focus:border-cyan-500"
              />
            </div>
          </div>

          {isRegister && (
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Requested Role</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full bg-[#111e38] border border-slate-700 text-slate-200 text-xs rounded-xl px-3 py-2.5 focus:outline-none focus:border-cyan-500"
              >
                <option value="OPERATOR">Field Officer (Operator)</option>
                <option value="VIEWER">Public Environmental Auditor (Viewer)</option>
                <option value="ADMIN">Chief Hydrogeologist (Admin)</option>
              </select>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full mt-2 flex items-center justify-center space-x-2 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 font-bold py-2.5 rounded-xl shadow-lg shadow-cyan-500/25 transition cursor-pointer disabled:opacity-50 text-xs"
          >
            <span>{loading ? 'Authenticating...' : isRegister ? 'Register Account' : 'Sign In to Portal'}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        {/* Toggle between Login and Register */}
        <div className="mt-5 text-center text-xs text-slate-400">
          {isRegister ? (
            <span>
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => setIsRegister(false)}
                className="text-cyan-400 font-bold hover:underline cursor-pointer"
              >
                Sign In
              </button>
            </span>
          ) : (
            <span>
              Need a new account?{' '}
              <button
                type="button"
                onClick={() => setIsRegister(true)}
                className="text-cyan-400 font-bold hover:underline cursor-pointer"
              >
                Create Account
              </button>
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

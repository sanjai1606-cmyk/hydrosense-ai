import React, { useState } from 'react';
import axios from 'axios';
import {
  X,
  Lock,
  Mail,
  User,
  Zap,
  ArrowRight,
  KeyRound,
  AlertCircle,
  Shield,
  Wrench,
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
      const msg = err.response?.data?.detail || 'Sign in failed. Please check your email and password.';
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
      setError('Demo sign in failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
      <div className="bg-white border border-slate-200 rounded-2xl shadow-2xl max-w-md w-full p-6 relative">
        {/* Close Button */}
        <button
          onClick={onClose}
          aria-label="Close modal"
          className="absolute top-4 right-4 text-slate-400 hover:text-slate-700 p-1.5 rounded-lg hover:bg-slate-100 transition cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Header */}
        <div className="text-center mb-6">
          <div className="inline-flex p-3 rounded-2xl bg-sky-50 border border-sky-200 text-sky-600 mb-3">
            <Lock className="h-6 w-6" />
          </div>
          <h3 className="text-xl font-bold text-slate-900 tracking-tight">
            {isRegister ? 'Create HydroSense Account' : 'Sign In to HydroSense'}
          </h3>
          <p className="text-xs text-slate-500 mt-1">
            Sign in to resolve alerts and manage groundwater stations
          </p>
        </div>

        {/* 1-Click Demo Access */}
        {!isRegister && (
          <div className="mb-6 p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
            <div className="text-[11px] font-bold text-slate-600 uppercase tracking-wider flex items-center space-x-1.5">
              <Zap className="h-3.5 w-3.5 text-sky-600" />
              <span>1-Click Demo Access</span>
            </div>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <button
                type="button"
                disabled={loading}
                onClick={() => handleQuickDemo('admin@hydrosense.ai', 'Admin@2026')}
                className="p-2.5 rounded-xl bg-white hover:bg-sky-50 border border-slate-200 hover:border-sky-300 text-left transition cursor-pointer shadow-sm disabled:opacity-50"
              >
                <div className="font-bold text-sky-700 flex items-center space-x-1.5">
                  <Shield className="h-3.5 w-3.5" />
                  <span>Admin</span>
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">Full alert &amp; station control</div>
              </button>

              <button
                type="button"
                disabled={loading}
                onClick={() => handleQuickDemo('officer@hydrosense.ai', 'Officer@2026')}
                className="p-2.5 rounded-xl bg-white hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 text-left transition cursor-pointer shadow-sm disabled:opacity-50"
              >
                <div className="font-bold text-emerald-700 flex items-center space-x-1.5">
                  <Wrench className="h-3.5 w-3.5" />
                  <span>Field Officer</span>
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">Monitoring &amp; alerts</div>
              </button>
            </div>
          </div>
        )}

        {/* Error Alert */}
        {error && (
          <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center space-x-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {isRegister && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Full Name</label>
              <div className="relative">
                <User className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  placeholder="e.g. Dr. Rajesh Sharma"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 text-slate-900 text-xs rounded-xl pl-9 pr-3 py-2.5 focus:outline-none focus:border-sky-500 focus:bg-white placeholder-slate-400"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Email Address</label>
            <div className="relative">
              <Mail className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                placeholder="name@hydrosense.ai"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 text-slate-900 text-xs rounded-xl pl-9 pr-3 py-2.5 focus:outline-none focus:border-sky-500 focus:bg-white placeholder-slate-400"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Password</label>
            <div className="relative">
              <KeyRound className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 text-slate-900 text-xs rounded-xl pl-9 pr-3 py-2.5 focus:outline-none focus:border-sky-500 focus:bg-white placeholder-slate-400"
              />
            </div>
          </div>

          {isRegister && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Role</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 text-slate-900 text-xs rounded-xl px-3 py-2.5 focus:outline-none focus:border-sky-500 focus:bg-white"
              >
                <option value="OPERATOR">Field Officer (Operator)</option>
                <option value="VIEWER">Public Auditor (Viewer)</option>
                <option value="ADMIN">Chief Hydrogeologist (Admin)</option>
              </select>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full mt-2 flex items-center justify-center space-x-2 bg-sky-600 hover:bg-sky-700 text-white font-semibold py-2.5 rounded-xl shadow-sm transition cursor-pointer disabled:opacity-50 text-xs"
          >
            <span>{loading ? 'Signing in...' : isRegister ? 'Create Account' : 'Sign In'}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        {/* Toggle between Login and Register */}
        <div className="mt-5 text-center text-xs text-slate-500">
          {isRegister ? (
            <span>
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => setIsRegister(false)}
                className="text-sky-600 font-semibold hover:underline cursor-pointer"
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
                className="text-sky-600 font-semibold hover:underline cursor-pointer"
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

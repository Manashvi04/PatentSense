import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Lock, Sparkles } from 'lucide-react';
import Input from '../components/Input';
import Button from '../components/Button';
import { authAPI } from '../utils/api';

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const token = searchParams.get('token');

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    if (!token) {
      setError('This reset link is missing its token. Request a new password reset.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('The passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      await authAPI.resetPassword(token, password);
      navigate('/login', { replace: true, state: { passwordReset: true } });
    } catch (err) {
      setError(err.message || 'Unable to reset your password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#000000] flex items-center justify-center p-6 text-[#D4D4D4]">
      <div className="w-full max-w-[420px] p-8 rounded-2xl border border-[#262626] bg-[#0A0A0A] space-y-6 shadow-2xl">
        <div className="text-center space-y-3">
          <div className="inline-flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-white text-black flex items-center justify-center">
              <Sparkles className="w-4 h-4 fill-black" />
            </div>
            <span className="font-display font-extrabold text-xl text-white">PATENTSENSE</span>
          </div>
          <h1 className="text-xl font-bold text-white">Choose a New Password</h1>
          <p className="text-xs text-[#A3A3A3]">Reset links expire after one hour and can only be used once.</p>
        </div>

        {error && (
          <p role="alert" className="rounded-xl border border-[#EF4444]/30 bg-[#EF4444]/10 px-4 py-3 text-xs font-semibold text-[#EF4444]">
            {error}
          </p>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="New Password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            icon={Lock}
            required
            minLength={6}
          />
          <Input
            label="Confirm New Password"
            type="password"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            icon={Lock}
            required
            minLength={6}
          />
          <Button type="submit" variant="primary" size="lg" loading={loading} className="w-full">
            Reset Password
          </Button>
        </form>

        <Link to="/forgot-password" className="inline-flex items-center gap-2 text-xs font-semibold text-[#A3A3A3] hover:text-white">
          <ArrowLeft className="w-3.5 h-3.5" /> Request another reset link
        </Link>
      </div>
    </div>
  );
}

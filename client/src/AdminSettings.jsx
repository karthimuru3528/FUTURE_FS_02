
import { useEffect, useState } from 'react';
import { api } from './api.js';

export default function AdminSettings({ onLogout }) {
  const [profile, setProfile] = useState({
    name: '',
    email: ''
  });

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    const loadProfile = async () => {
      try {
        const data = await api('/auth/me');
        setProfile({
          name: data.name || 'Admin',
          email: data.email || ''
        });
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    loadProfile();
  }, []);

  const updateProfile = async e => {
    e.preventDefault();
    setError('');
    setSuccess('');

    try {
      setSavingProfile(true);

      const data = await api('/auth/profile', {
        method: 'PATCH',
        body: { name: profile.name }
      });

      setProfile(prev => ({
        ...prev,
        name: data.name
      }));

      setSuccess('Profile updated successfully!');
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingProfile(false);
    }
  };

  const updatePassword = async e => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (newPassword.length < 8) {
      setError('New password must contain at least 8 characters.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('New passwords do not match.');
      return;
    }

    try {
      setChangingPassword(true);

      const data = await api('/auth/change-password', {
        method: 'PATCH',
        body: {
          currentPassword,
          newPassword
        }
      });

      setSuccess(data.message);

      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');

      // Return to login after changing the password.
      setTimeout(() => onLogout(), 1200);
    } catch (err) {
      setError(err.message);
    } finally {
      setChangingPassword(false);
    }
  };

  if (loading) {
    return <div className="panel">Loading admin profile...</div>;
  }

  return (
    <section className="admin-settings">
      <div className="settings-heading">
        <div>
          <h2>Admin Profile & Settings</h2>
          <p className="muted">
            Manage your account information and security.
          </p>
        </div>
      </div>

      {error && <div className="settings-message settings-error">{error}</div>}
      {success && <div className="settings-message settings-success">{success}</div>}

      <div className="settings-grid">

        {/* PROFILE INFORMATION */}
        <form className="panel settings-card" onSubmit={updateProfile}>
          <div className="settings-card-heading">
            <span>👤</span>
            <div>
              <h3>Profile Information</h3>
              <p className="muted">Update your admin details.</p>
            </div>
          </div>

          <label>
            Admin Name
            <input
              type="text"
              value={profile.name}
              onChange={e =>
                setProfile(prev => ({
                  ...prev,
                  name: e.target.value
                }))
              }
              maxLength={60}
              required
            />
          </label>

          <label>
            Email Address
            <input
              type="email"
              value={profile.email}
              disabled
            />
          </label>

          <button className="primary" disabled={savingProfile}>
            {savingProfile ? 'Saving...' : 'Save Profile'}
          </button>
        </form>

        {/* PASSWORD SETTINGS */}
        <form className="panel settings-card" onSubmit={updatePassword}>
          <div className="settings-card-heading">
            <span>🔒</span>
            <div>
              <h3>Change Password</h3>
              <p className="muted">Keep your account secure.</p>
            </div>
          </div>

          <label>
            Current Password
            <input
              type="password"
              value={currentPassword}
              onChange={e => setCurrentPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
          </label>

          <label>
            New Password
            <input
              type="password"
              value={newPassword}
              onChange={e => setNewPassword(e.target.value)}
              minLength={8}
              autoComplete="new-password"
              required
            />
          </label>

          <label>
            Confirm New Password
            <input
              type="password"
              value={confirmPassword}
              onChange={e => setConfirmPassword(e.target.value)}
              minLength={8}
              autoComplete="new-password"
              required
            />
          </label>

          <small className="muted">
            Use at least 8 characters.
          </small>

          <button className="primary" disabled={changingPassword}>
            {changingPassword ? 'Changing...' : 'Change Password'}
          </button>
        </form>

      </div>
    </section>
  );
}

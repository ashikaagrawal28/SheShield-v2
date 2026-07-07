import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MdSecurity } from 'react-icons/md';

function Register() {
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [phone, setPhone] = useState('');
    const [role, setRole] = useState('user');
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!name || !email || !password || !phone) {
            setError('Please fill in all fields.');
            return;
        }
        setError('');
        setSuccess('');
        setLoading(true);
        try {
            const response = await fetch('http://localhost:5000/api/auth/register', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, email, password, phone, role }),
            });
            const data = await response.json();
            if (!response.ok) {
                throw new Error(data.error || 'Registration failed');
            }
            setSuccess('Account created successfully! Redirecting...');
            setTimeout(() => navigate('/login'), 2000);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-gray-950 text-white flex flex-col items-center justify-center px-4 py-8">
            <div className="flex items-center gap-2 cursor-pointer mb-6" onClick={() => navigate('/')}>
                <MdSecurity className="text-purple-500 text-3xl" />
                <span className="text-xl font-bold text-purple-400">SheShield</span>
            </div>
            <div className="bg-gray-900 border border-purple-900 rounded-2xl p-8 w-full max-w-md shadow-lg shadow-purple-500/10">
                <h2 className="text-2xl font-bold mb-6 text-center text-purple-400">Create Account</h2>
                {error && (
                    <div className="mb-4 p-3 bg-red-950/50 border border-red-900 text-red-400 rounded-lg text-sm">
                        {error}
                    </div>
                )}
                {success && (
                    <div className="mb-4 p-3 bg-green-950/50 border border-green-900 text-green-400 rounded-lg text-sm">
                        {success}
                    </div>
                )}
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label className="block text-gray-400 text-sm mb-1">Full Name</label>
                        <input
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            className="w-full bg-gray-950 border border-purple-900 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-purple-500 transition"
                            required
                        />
                    </div>
                    <div>
                        <label className="block text-gray-400 text-sm mb-1">Email Address</label>
                        <input
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            className="w-full bg-gray-950 border border-purple-900 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-purple-500 transition"
                            required
                        />
                    </div>
                    <div>
                        <label className="block text-gray-400 text-sm mb-1">Phone Number</label>
                        <input
                            type="text"
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            className="w-full bg-gray-950 border border-purple-900 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-purple-500 transition"
                            required
                        />
                    </div>
                    <div>
                        <label className="block text-gray-400 text-sm mb-1">Password</label>
                        <input
                            type="password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            className="w-full bg-gray-950 border border-purple-900 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-purple-500 transition"
                            required
                        />
                    </div>
                    <div>
                        <label className="block text-gray-400 text-sm mb-1">Account Role</label>
                        <div className="flex gap-4 mt-2">
                            <label className="inline-flex items-center text-sm cursor-pointer">
                                <input
                                    type="radio"
                                    name="role"
                                    value="user"
                                    checked={role === 'user'}
                                    onChange={() => setRole('user')}
                                    className="accent-purple-650 h-4 w-4 bg-gray-950 border-purple-900 text-purple-600 focus:ring-0"
                                />
                                <span className="ml-2 text-gray-300">Seeking Shield (User)</span>
                            </label>
                            <label className="inline-flex items-center text-sm cursor-pointer">
                                <input
                                    type="radio"
                                    name="role"
                                    value="volunteer"
                                    checked={role === 'volunteer'}
                                    onChange={() => setRole('volunteer')}
                                    className="accent-purple-650 h-4 w-4 bg-gray-950 border-purple-900 text-purple-600 focus:ring-0"
                                />
                                <span className="ml-2 text-gray-300">Womens Guard (Volunteer)</span>
                            </label>
                        </div>
                    </div>
                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full py-3 bg-purple-600 hover:bg-purple-700 disabled:bg-purple-800 rounded-lg font-semibold transition"
                    >
                        {loading ? 'Registering...' : 'Register'}
                    </button>
                </form>
                <p className="mt-6 text-center text-gray-500 text-sm">
                    Already have an account?{' '}
                    <span onClick={() => navigate('/login')} className="text-purple-400 cursor-pointer hover:underline">
                        Login here
                    </span>
                </p>
            </div>
        </div>
    );
}

export default Register;

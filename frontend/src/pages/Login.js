import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MdSecurity } from 'react-icons/md';

function Login() {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!email || !password) {
            setError('Please fill in all fields.');
            return;
        }
        setError('');
        setLoading(true);
        try {
            const response = await fetch('http://localhost:5000/api/auth/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password }),
            });
            const data = await response.json();
            if (!response.ok) {
                throw new Error(data.error || 'Login failed');
            }
            localStorage.setItem('token', data.token);
            localStorage.setItem('user', JSON.stringify(data.user));
            navigate('/home');
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-gray-950 text-white flex flex-col items-center justify-center px-4">
            <div className="absolute top-6 flex items-center gap-2 cursor-pointer" onClick={() => navigate('/')}>
                <MdSecurity className="text-purple-500 text-3xl" />
                <span className="text-xl font-bold text-purple-400">SheShield</span>
            </div>
            <div className="bg-gray-900 border border-purple-900 rounded-2xl p-8 w-full max-w-md shadow-lg shadow-purple-500/10">
                <h2 className="text-2xl font-bold mb-6 text-center text-purple-400">Sign In</h2>
                {error && (
                    <div className="mb-4 p-3 bg-red-950/50 border border-red-900 text-red-400 rounded-lg text-sm">
                        {error}
                    </div>
                )}
                <form onSubmit={handleSubmit} className="space-y-4">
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
                        <label className="block text-gray-400 text-sm mb-1">Password</label>
                        <input
                            type="password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            className="w-full bg-gray-950 border border-purple-900 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-purple-500 transition"
                            required
                        />
                    </div>
                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full py-3 bg-purple-600 hover:bg-purple-700 disabled:bg-purple-800 rounded-lg font-semibold transition"
                    >
                        {loading ? 'Please wait...' : 'Login'}
                    </button>
                </form>
                <p className="mt-6 text-center text-gray-500 text-sm">
                    Don't have an account?{' '}
                    <span onClick={() => navigate('/register')} className="text-purple-400 cursor-pointer hover:underline">
                        Register here
                    </span>
                </p>
            </div>
        </div>
    );
}

export default Login;

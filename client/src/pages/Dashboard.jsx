import { useEffect, useState } from 'react';
import api, { errMsg } from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function Dashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/reports/dashboard')
      .then((r) => setData(r.data.data))
      .catch((e) => setError(errMsg(e)));
  }, []);

  return (
    <div className="container">
      <h2>Welcome, {user.name}</h2>
      {error && <p className="error">{error}</p>}
      {data && <pre className="card">{JSON.stringify(data, null, 2)}</pre>}
    </div>
  );
}
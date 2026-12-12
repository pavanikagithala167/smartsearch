import { useCallback, useEffect, useState } from 'react';
import Header from './components/Header';
import SearchDashboard from './components/SearchDashboard';
import InventoryDashboard from './components/InventoryDashboard';
import AnalyticsDashboard from './components/AnalyticsDashboard';
import BenchmarkDashboard from './components/BenchmarkDashboard';
import { checkHealth } from './services/api';

export default function App() {
  const [activeTab, setActiveTab] = useState('search');
  const [healthState, setHealthState] = useState({
    status: 'checking',
    message: '',
  });

  const verifyBackend = useCallback(async () => {
    setHealthState({ status: 'checking', message: '' });
    try {
      const response = await checkHealth();
      setHealthState({
        status: 'online',
        message: response.message || 'SearchSmart X backend is running',
      });
    } catch (error) {
      setHealthState({
        status: 'offline',
        message: error.message || 'Could not reach backend server',
      });
    }
  }, []);

  useEffect(() => {
    verifyBackend();
  }, [verifyBackend]);

  return (
    <div className="app-shell">
      <Header
        activeTab={activeTab}
        onTabChange={setActiveTab}
        healthState={healthState}
        onRefreshHealth={verifyBackend}
      />
      {activeTab === 'search' && <SearchDashboard />}
      {activeTab === 'inventory' && <InventoryDashboard />}
      {activeTab === 'analytics' && <AnalyticsDashboard />}
      {activeTab === 'benchmark' && <BenchmarkDashboard />}
    </div>
  );
}

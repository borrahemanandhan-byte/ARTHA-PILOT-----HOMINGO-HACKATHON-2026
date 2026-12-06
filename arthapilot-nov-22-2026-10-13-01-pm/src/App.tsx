import React from 'react';
import { FinanceProvider, useFinance } from './context/FinanceContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Layout } from './components/Layout';
import { ToastContainer } from './components/ToastContainer';
import { OnboardingPage } from './pages/OnboardingPage';
import { DashboardPage } from './pages/DashboardPage';
import { TransactionsPage } from './pages/TransactionsPage';
import { InvoicesPage } from './pages/InvoicesPage';
import { CashFlowPage } from './pages/CashFlowPage';
import { ExpenseIntelligencePage } from './pages/ExpenseIntelligencePage';
import { LoanPlannerPage } from './pages/LoanPlannerPage';
import { AiAdvisorPage } from './pages/AiAdvisorPage';
import { FinancialHealthPage } from './pages/FinancialHealthPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';

const AppRouter: React.FC = () => {
  const { activePage } = useFinance();

  if (activePage === 'onboarding') {
    return <OnboardingPage />;
  }

  const renderWorkspacePage = () => {
    switch (activePage) {
      case 'dashboard':
        return <DashboardPage />;
      case 'transactions':
        return <TransactionsPage />;
      case 'invoices':
        return <InvoicesPage />;
      case 'cashflow':
        return <CashFlowPage />;
      case 'expenses':
        return <ExpenseIntelligencePage />;
      case 'loans':
        return <LoanPlannerPage />;
      case 'advisor':
        return <AiAdvisorPage />;
      case 'health':
        return <FinancialHealthPage />;
      case 'reports':
        return <ReportsPage />;
      case 'settings':
        return <SettingsPage />;
      default:
        return <DashboardPage />;
    }
  };

  return <Layout>{renderWorkspacePage()}</Layout>;
};

export default function App() {
  return (
    <ErrorBoundary>
      <FinanceProvider>
        <AppRouter />
        <ToastContainer />
      </FinanceProvider>
    </ErrorBoundary>
  );
}

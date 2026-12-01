import { BrowserRouter } from 'react-router-dom';
import { App } from './App';
import './index.css';

export default function IntegratedERP() {
  return <BrowserRouter basename="/erp"><App /></BrowserRouter>;
}

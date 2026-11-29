// wdth.css has the width axis too: the condensed headings and number tiles need it.
import '@fontsource-variable/archivo/wdth.css';
import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)

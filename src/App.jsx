import { BrowserRouter, Routes, Route } from 'react-router-dom'
import Place from './place/Place'
// import Home from './components/Home'
// import Login from './pages/Login'
// import SignUp from './pages/SignUp'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Place />} />
        <Route path="/places" element={<Place />} />
        {/* Uncomment these routes when you create the components */}
        {/* <Route path="/login" element={<Login />} /> */}
        {/* <Route path="/signup" element={<SignUp />} /> */}
      </Routes>
    </BrowserRouter>
  )
}

export default App

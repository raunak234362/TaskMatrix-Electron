import { Navigate, Outlet } from 'react-router-dom'
import { getAuthSessionItem } from '../utils/authSession'

const RequireAuth = () => {
  const token = getAuthSessionItem('token')
  //   const userInfo = useSelector((state) => state.userData.userData);
  //   const navigate = useNavigate();

  // Optional redirect logic for first-time login (commented out by default)
  // useEffect(() => {
  //   if (token && userInfo?.is_firstLogin) {
  //     navigate("/change-password/");
  //   }
  // }, [token, userInfo, navigate]);

  if (!token) {
    return <Navigate to="/" replace />
  }

  return <Outlet />
}

export default RequireAuth

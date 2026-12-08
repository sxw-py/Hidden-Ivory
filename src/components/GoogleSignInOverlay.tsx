import { GoogleLogin, GoogleOAuthProvider } from '@react-oauth/google';

interface Props {
  onSuccess: (credential: string) => void;
}

export default function GoogleSignInOverlay({ onSuccess }: Props) {
  return (
    <GoogleOAuthProvider clientId={import.meta.env.VITE_GOOGLE_CLIENT_ID}>
      <GoogleLogin
        type="icon"
        shape="circle"
        size="medium"
        onSuccess={(res) => {
          if (res.credential) onSuccess(res.credential);
        }}
        onError={() => console.error('Login Failed')}
      />
    </GoogleOAuthProvider>
  );
}

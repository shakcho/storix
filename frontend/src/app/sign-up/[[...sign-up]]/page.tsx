import { SignUp } from '@clerk/nextjs';

export default function SignUpPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-background via-background to-accent/20 p-4">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <h1 className="mb-2 text-3xl font-bold text-foreground">Join Storix</h1>
          <p className="text-muted-foreground">Start your writing journey today</p>
        </div>
        <SignUp redirectUrl="/dashboard" signInUrl="/sign-in" />
      </div>
    </div>
  );
}

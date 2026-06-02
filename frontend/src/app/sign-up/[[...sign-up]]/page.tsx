import { SignUp } from '@clerk/nextjs'

export default function SignUpPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background via-background to-accent/20 p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-foreground mb-2">Join Storix</h1>
          <p className="text-muted-foreground">Start your writing journey today</p>
        </div>
        <SignUp redirectUrl="/dashboard" signInUrl="/sign-in" />
      </div>
    </div>
  )
}

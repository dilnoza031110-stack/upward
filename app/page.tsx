import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ArrowRight, Sparkles } from "lucide-react";

export default function Home() {
  return (
    <main className="min-h-screen">
      <div className="mx-auto flex max-w-4xl flex-col items-center justify-center gap-8 px-6 py-24 text-center">
        <div className="inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-sm text-muted-foreground">
          <Sparkles className="size-4" />
          Ready to build
        </div>
        <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
          Welcome to your app
        </h1>
        <p className="max-w-xl text-balance text-lg leading-relaxed text-muted-foreground">
          This is a fresh Next.js project with Tailwind CSS and shadcn/ui
          already wired up. Tell me what you want to build and we&apos;ll take
          it from here.
        </p>
        <div className="flex flex-col gap-3 sm:flex-row">
          <Button size="lg" className="gap-2">
            Get started
            <ArrowRight className="size-4" />
          </Button>
          <Button size="lg" variant="outline">
            Learn more
          </Button>
        </div>
        <div className="grid w-full gap-4 pt-12 sm:grid-cols-3">
          <Card className="text-left">
            <CardHeader>
              <CardTitle>Fast</CardTitle>
              <CardDescription>Powered by Next.js</CardDescription>
            </CardHeader>
            <CardContent />
          </Card>
          <Card className="text-left">
            <CardHeader>
              <CardTitle>Modern</CardTitle>
              <CardDescription>Tailwind CSS v4 styling</CardDescription>
            </CardHeader>
            <CardContent />
          </Card>
          <Card className="text-left">
            <CardHeader>
              <CardTitle>Composable</CardTitle>
              <CardDescription>shadcn/ui components</CardDescription>
            </CardHeader>
            <CardContent />
          </Card>
        </div>
      </div>
    </main>
  );
}

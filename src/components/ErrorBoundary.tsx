import { Component, type ErrorInfo, type ReactNode } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";
import type { AppLang } from "../types";

interface Props {
  children: ReactNode;
  lang: AppLang;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: "" };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || "Unexpected error",
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("AMIGO1 ErrorBoundary caught:", error, info);
  }

  private handleRetry = () => {
    this.setState({ hasError: false, message: "" });
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const isFr = this.props.lang === "fr";

    return (
      <div
        dir={isFr ? "ltr" : "rtl"}
        className="min-h-dvh w-full bg-slate-100 text-slate-900 flex items-center justify-center p-4"
      >
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-lg overflow-hidden">
          <div className="px-5 py-4 bg-blue-700 text-white flex items-center gap-2.5">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <h1 className="text-base font-bold">
              {isFr ? "Une erreur est survenue" : "حدث خطأ غير متوقع"}
            </h1>
          </div>
          <div className="p-5 space-y-4">
            <p className="text-sm text-slate-700 leading-relaxed">
              {isFr
                ? "L'application a rencontré un problème de chargement ou d'autorisation. Veuillez réessayer."
                : "واجه التطبيق مشكلة أثناء التحميل أو التحقق من الصلاحيات. يمكنك المحاولة مرة أخرى."}
            </p>
            <button
              type="button"
              onClick={this.handleRetry}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold transition-colors min-h-[44px]"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{isFr ? "Réessayer" : "إعادة المحاولة"}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}

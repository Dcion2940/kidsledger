import React from "react";
export class HouseholdLedgerBoundary extends React.Component<
  { children: React.ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <div role="alert">
        家庭帳本畫面暫時無法顯示，其他功能仍可切換。
        <button onClick={() => this.setState({ failed: false })}>
          重新開啟帳本
        </button>
      </div>
    ) : (
      this.props.children
    );
  }
}

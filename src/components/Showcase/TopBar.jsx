import ViewSwitcher from "./ViewSwitcher";
import MainNavigation from "./MainNavigation";

export default function TopBar({
  viewMode,
  activeViews,
  onViewChange,
  onReset,
  section,
  onSectionChange,
}) {
  return (
    <header className="showcase__topbar">
      <div className="showcase__topbar-views">
        <ViewSwitcher
          value={viewMode}
          activeViews={activeViews}
          onChange={onViewChange}
          onReset={onReset}
        />
      </div>

      <div className="showcase__topbar-nav">
        <MainNavigation
          value={section}
          onChange={onSectionChange}
        />
      </div>
    </header>
  );
}
export default function AppLogo() {
    return (
        <>
            <div className="flex aspect-square size-8 shrink-0 items-center justify-center overflow-hidden rounded-md border border-border/60 bg-background">
                <img
                    src="/drivent_lght.jpeg"
                    alt="Drivent"
                    className="size-full object-cover dark:hidden"
                />
                <img
                    src="/drivent_drk.jpeg"
                    alt="Drivent"
                    className="hidden size-full object-cover dark:block"
                />
            </div>
            <div className="ml-1.5 grid flex-1 text-left text-sm group-data-[collapsible=icon]:hidden">
                <span className="truncate leading-tight font-semibold tracking-tight">
                    Drivent
                </span>
            </div>
        </>
    );
}

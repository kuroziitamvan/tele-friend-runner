<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Profile updates use the generated current-project admin client after bearer authentication, never legacy database aliases; stale external DNS must not break the updater.
- Keep profile runtime in bot_settings.bot_started_at and the hourly trigger separate from daily announcements; deployment must not reset persisted runtime.
- Profile errors expose only fixed stage codes, never raw fetch errors, because Telegram URLs contain credentials.
- Keep the panel's Node runner isolated from the Worker app; forward authenticated Telegram updates to the existing handler so inventory and business logic remain in the current database without copying privileged database credentials.

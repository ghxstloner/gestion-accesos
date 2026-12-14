import { cx } from '@/utils/cx';

/** BoardUI skeleton block (components/base/skeleton/skeleton.tsx). */
function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden
      className={cx('bui-skeleton block rounded-xl bg-text-primary/8', className)}
      {...props}
    />
  );
}

export { Skeleton };

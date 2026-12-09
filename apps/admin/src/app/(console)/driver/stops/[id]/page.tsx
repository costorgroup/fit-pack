import { redirect } from 'next/navigation';

// Stop actions live on the driver's route screen (one list, in route order).
const DriverStopPage = async ({ params }: PageProps<'/driver/stops/[id]'>) => {
  await params;
  redirect('/driver/today');
};

export default DriverStopPage;

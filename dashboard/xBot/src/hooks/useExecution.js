import { useEffect, useState } from 'react';
import api from '@/api/client';

export default function useExecution() {
    const [enabled, setEnabled] = useState(null);
    useEffect(() => {
        let current = true;
        api.get('/capabilities').then(data => {
            if (current) setEnabled(data.execution === true);
        }).catch(() => { if (current) setEnabled(false); });
        return () => { current = false; };
    }, []);
    return enabled;
}

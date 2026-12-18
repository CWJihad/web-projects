import { Todo } from '@/generated/prisma/client';
import { useUser } from '@clerk/nextjs'
import React, { useState } from 'react'

const page = () => {

    const {user} = useUser()
    const [todos, setTodos] = useState<Todo[]>([]);
    
  return (
    <div>
      
    </div>
  )
}

export default page
